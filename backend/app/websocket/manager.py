import asyncio
import json
import logging
import time
import uuid
from collections import deque
from datetime import UTC, datetime

import redis.asyncio as redis
from fastapi import WebSocket
from redis.asyncio.retry import Retry
from redis.backoff import NoBackoff

from app.core.config import get_settings

logger = logging.getLogger(__name__)

#: How often the server pings each open socket.
HEARTBEAT_INTERVAL_SECONDS = 30
#: A socket with no inbound traffic for this long is considered dead.
#: Comfortably more than two intervals so one missed pong on a briefly
#: flaky connection doesn't disconnect someone who's still there.
HEARTBEAT_TIMEOUT_SECONDS = 90

#: Every worker process subscribes to this one channel and filters by
#: user_id itself on receipt, rather than each process managing per-user
#: subscriptions. Simplest correct fan-out at this app's traffic — a
#: subscription-per-user scheme would need bookkeeping every connect/
#: disconnect just to avoid work a filter-on-receive already does for free.
BROADCAST_CHANNEL = "ws:broadcast"

#: One sorted set per person who is online: the processes that hold a connection, each with the time until which
#: that counts. Renewed by the heartbeat, so a process that crashed is forgotten.
ONLINE_KEY = "ws:online:{}"
ONLINE_SECONDS = 2 * HEARTBEAT_INTERVAL_SECONDS + 15

#: Redis answers in a millisecond or not at all. Nobody waits longer than this for their message to be sent.
REDIS_TIMEOUT_SECONDS = 2
#: Pause before a process that lost Redis tries again.
RECONNECT_SECONDS = 1
#: Pause before held events go out: by then every other process has tried again as well, and listens.
CATCH_UP_SECONDS = REDIS_TIMEOUT_SECONDS + RECONNECT_SECONDS + 1
#: Enough for a long outage. Nothing is lost beyond it, only not live: messages are saved before they are sent.
MAX_HELD_EVENTS = 1000


class ConnectionManager:
    def __init__(self) -> None:
        self._connections: dict[uuid.UUID, set[WebSocket]] = {}
        #: Last time we heard anything from each socket. A client that never
        #: speaks unprompted still refreshes this via its pong replies.
        self._last_seen: dict[WebSocket, datetime] = {}
        self._reaper: asyncio.Task | None = None
        self._redis: "redis.Redis | None" = None
        self._listener: asyncio.Task | None = None
        self._subscribed = asyncio.Event()
        #: Events the other processes have not got, because Redis was away.
        self._held: deque[tuple[uuid.UUID, dict]] = deque(maxlen=MAX_HELD_EVENTS)
        self._catching_up: asyncio.Task | None = None
        self._id = uuid.uuid4().hex
        self._goodbyes: set[asyncio.Task] = set()

    async def connect(self, user_id: uuid.UUID, websocket: WebSocket) -> None:
        await websocket.accept()
        self._connections.setdefault(user_id, set()).add(websocket)
        self.touch(websocket)
        await self._announce(user_id)

    def touch(self, websocket: WebSocket) -> None:
        """Record client liveness. Called on every inbound frame."""
        self._last_seen[websocket] = datetime.now(UTC)

    def disconnect(self, user_id: uuid.UUID, websocket: WebSocket) -> None:
        self._last_seen.pop(websocket, None)
        connections = self._connections.get(user_id)
        if connections is None:
            return
        connections.discard(websocket)
        if not connections:
            del self._connections[user_id]
            if self._redis is not None:
                goodbye = asyncio.create_task(self._say_goodbye(user_id))
                self._goodbyes.add(goodbye)
                goodbye.add_done_callback(self._goodbyes.discard)

    async def _announce(self, *user_ids: uuid.UUID) -> None:
        """Tells the other processes that these people are online."""
        if not user_ids or not self._subscribed.is_set():
            return
        try:
            pipe = self._redis.pipeline(transaction=False)
            for user_id in user_ids:
                key = ONLINE_KEY.format(user_id)
                pipe.zadd(key, {self._id: time.time() + ONLINE_SECONDS})
                pipe.expire(key, ONLINE_SECONDS)
            await pipe.execute()
        except Exception as exc:  # noqa: BLE001 - at worst somebody gets an email too many
            logger.warning("Redis did not take who is online: %r", exc)

    async def _say_goodbye(self, user_id: uuid.UUID) -> None:
        # A reloaded page may be back already.
        if user_id in self._connections or not self._subscribed.is_set():
            return
        try:
            await self._redis.zrem(ONLINE_KEY.format(user_id), self._id)
        except Exception as exc:  # noqa: BLE001 - it expires by itself
            logger.warning("Redis did not take who left: %r", exc)

    async def _send_local(self, user_id: uuid.UUID, data: dict) -> None:
        """Delivers only to sockets this process itself currently holds."""
        for websocket in list(self._connections.get(user_id, ())):
            try:
                await websocket.send_json(data)
            except Exception:
                self.disconnect(user_id, websocket)

    async def send_to_user(self, user_id: uuid.UUID, data: dict) -> None:
        """Publishes for every worker process to see, rather than delivering
        locally here directly.

        Production runs multiple Uvicorn worker *processes*, each with its
        own independent copy of `_connections` — a user's live socket is
        registered in whichever process happened to accept their WebSocket
        upgrade, which is effectively random from this process's point of
        view. A purely local send silently misses the recipient whenever
        their socket lives in a different process, which used to be exactly
        this bug: a message saved correctly but never pushed live.

        Every process (including this one) subscribes to the same Redis
        channel via `start_pubsub` and delivers locally to whatever sockets
        it actually holds, so publishing here is correct regardless of which
        process — or how many — end up holding the recipient's connection.
        """
        if self._redis is None:
            await self._send_local(user_id, data)
            return
        catching_up = self._catching_up is not None and not self._catching_up.done()
        if self._subscribed.is_set() and not catching_up:
            try:
                await self._publish({"user_id": str(user_id), "data": data})
                return
            except Exception as exc:  # noqa: BLE001 - the message is saved, so sending it must not fail
                logger.warning("Redis did not take a live event: %r", exc)
        await self._hold(user_id, data)

    async def _publish(self, event: dict) -> None:
        await self._redis.publish(BROADCAST_CHANNEL, json.dumps(event))

    async def _hold(self, user_id: uuid.UUID, data: dict) -> None:
        """Delivers here at once, and to the other processes when Redis is back."""
        await self._send_local(user_id, data)
        if data.get("type") != "typing":  # Old news by then.
            self._held.append((user_id, data))
        self._start_catch_up()

    def _start_catch_up(self) -> None:
        if self._catching_up is None or self._catching_up.done():
            self._catching_up = asyncio.create_task(self._catch_up())

    async def _catch_up(self) -> None:
        while True:
            await self._subscribed.wait()
            await asyncio.sleep(CATCH_UP_SECONDS)
            if not self._subscribed.is_set():
                continue
            try:
                while self._held:
                    user_id, data = held = self._held.popleft()
                    try:
                        # `from`: this process has delivered it already.
                        await self._publish({"user_id": str(user_id), "data": data, "from": self._id})
                    except Exception:
                        self._held.appendleft(held)
                        raise
                return
            except Exception as exc:  # noqa: BLE001 - tried again until it works
                logger.warning("Redis did not take the held live events: %r", exc)

    async def is_online(self, user_id: uuid.UUID) -> bool:
        """Connected to any process. While Redis is away only this one is known."""
        if self._connections.get(user_id):
            return True
        if not self._subscribed.is_set():
            return False
        try:
            return await self._redis.zcount(ONLINE_KEY.format(user_id), time.time(), "+inf") > 0
        except Exception as exc:  # noqa: BLE001 - better an email too many than none
            logger.warning("Redis did not say who is online: %r", exc)
            return False

    async def online_ids(self) -> set[uuid.UUID]:
        """Everybody connected to any process. While Redis is away only this one is known."""
        found = set(self._connections)
        if not self._subscribed.is_set():
            return found
        try:
            now = time.time()
            prefix = ONLINE_KEY.format("")
            async for key in self._redis.scan_iter(match=ONLINE_KEY.format("*"), count=500):
                if await self._redis.zcount(key, now, "+inf"):
                    found.add(uuid.UUID(key.removeprefix(prefix)))
        except Exception as exc:  # noqa: BLE001 - a number for staff, nothing depends on it
            logger.warning("Redis did not say who is online: %r", exc)
        return found

    def redis(self) -> "redis.Redis | None":
        """For who only looks or counts. Null before the start and in tests."""
        return self._redis

    def connection_count(self) -> int:
        return sum(len(s) for s in self._connections.values())

    # -- Redis fan-out -----------------------------------------------------

    async def start_pubsub(self) -> None:
        """Subscribes this process to the shared broadcast channel, and again whenever Redis was away.

        Started inside the running event loop (see main.py's lifespan) for
        the same reason start_heartbeat is — a Redis connection has to be
        opened from inside the loop it'll be used on. Waits for the first
        attempt, so a process that takes connections already listens. Without
        Redis the app starts anyway and delivers within this process.
        """
        if self._listener is not None and not self._listener.done():
            return
        # No silent retries inside the library: a gap in listening has to be noticed here.
        self._redis = redis.from_url(
            get_settings().REDIS_URL,
            decode_responses=True,
            socket_timeout=REDIS_TIMEOUT_SECONDS,
            socket_connect_timeout=REDIS_TIMEOUT_SECONDS,
            retry=Retry(NoBackoff(), 0),
        )
        tried = asyncio.Event()
        self._listener = asyncio.create_task(self._run_pubsub(tried))
        await tried.wait()

    async def _run_pubsub(self, tried: asyncio.Event) -> None:
        """Listens for as long as the process lives."""
        away = False
        while True:
            pubsub = self._redis.pubsub()
            try:
                await pubsub.subscribe(BROADCAST_CHANNEL)
                self._subscribed.set()
                tried.set()
                await self._announce(*self._connections)
                if away:
                    logger.info("Redis is back, live delivery between processes works again")
                    away = False
                    self._start_catch_up()
                async for message in pubsub.listen():
                    if message["type"] == "message":
                        await self._receive(message["data"])
            except Exception as exc:  # noqa: BLE001 - whatever it was, the next attempt follows
                if not away:
                    logger.warning("Lost Redis, live delivery stays within this process for now: %r", exc)
            finally:
                self._subscribed.clear()
                try:
                    await pubsub.aclose()
                except Exception:  # noqa: BLE001 - it is gone already
                    pass
            away = True
            tried.set()
            await asyncio.sleep(RECONNECT_SECONDS)

    async def _receive(self, raw: str) -> None:
        try:
            event = json.loads(raw)
            if event.get("from") != self._id:
                await self._send_local(uuid.UUID(event["user_id"]), event["data"])
        except Exception:
            logger.exception("Malformed WebSocket fan-out message")

    async def stop_pubsub(self) -> None:
        for task in (self._listener, self._catching_up, *self._goodbyes):
            if task is not None:
                task.cancel()
                await asyncio.gather(task, return_exceptions=True)
        self._listener = self._catching_up = None
        if self._redis is not None:
            await self._redis.aclose()
            self._redis = None

    # -- heartbeat -------------------------------------------------------

    async def sweep(self) -> int:
        """Ping every socket and drop the ones that have gone quiet.

        Without this, a client that vanishes uncleanly (lid closed, network
        dropped) stays registered until the next send happens to fail. That
        leaks memory and — worse — keeps `is_online` returning True for
        someone who isn't there, which suppresses the offline-email path in
        notification_service so they never learn they got a message.

        Returns how many connections were reaped, for tests/observability.
        """
        now = datetime.now(UTC)
        reaped = 0

        for user_id, sockets in list(self._connections.items()):
            for websocket in list(sockets):
                last = self._last_seen.get(websocket)
                if last is not None and (now - last).total_seconds() > HEARTBEAT_TIMEOUT_SECONDS:
                    logger.info("Reaping stale WebSocket for user %s", user_id)
                    self.disconnect(user_id, websocket)
                    reaped += 1
                    try:
                        await websocket.close(code=1001)
                    except Exception:
                        pass  # already gone — removing it from the registry is the point
                    continue

                try:
                    # Application-level ping: Starlette doesn't surface
                    # protocol ping/pong, so the client replies with a
                    # `pong` frame that the /ws handler counts as liveness.
                    await websocket.send_json({"type": "ping"})
                except Exception:
                    self.disconnect(user_id, websocket)
                    reaped += 1

        await self._announce(*self._connections)
        return reaped

    async def _run_heartbeat(self) -> None:
        while True:
            await asyncio.sleep(HEARTBEAT_INTERVAL_SECONDS)
            try:
                await self.sweep()
            except Exception:
                # A sweep failure must never kill the loop — that would
                # silently disable reaping for the process's lifetime.
                logger.exception("WebSocket heartbeat sweep failed")

    def start_heartbeat(self) -> None:
        if self._reaper is None or self._reaper.done():
            self._reaper = asyncio.create_task(self._run_heartbeat())

    async def stop_heartbeat(self) -> None:
        if self._reaper is not None:
            self._reaper.cancel()
            try:
                await self._reaper
            except asyncio.CancelledError:
                pass
            self._reaper = None


manager = ConnectionManager()
