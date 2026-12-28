"""Live messages travel through Redis, because every worker process only knows its own sockets.
Redis restarts now and then (an update, a crash). That may cost a moment, never the live chat."""

import asyncio
import json
import uuid

from app.websocket import manager as module
from app.websocket.manager import ConnectionManager


class Socket:
    def __init__(self) -> None:
        self.received: list[dict] = []

    async def accept(self) -> None: ...

    async def send_json(self, data: dict) -> None:
        self.received.append(data)


class RestartingRedis:
    """Loses its connection once, then works again and has a message waiting."""

    def __init__(self, user_id: uuid.UUID) -> None:
        self.message = json.dumps({"user_id": str(user_id), "data": {"type": "message"}})
        self.connections = 0

    async def ping(self) -> None: ...
    async def subscribe(self, *_) -> None: ...
    async def unsubscribe(self, *_) -> None: ...
    async def aclose(self) -> None: ...

    def pubsub(self) -> "RestartingRedis":
        return self

    async def publish(self, *_) -> None:
        raise ConnectionError("Redis is restarting")

    async def listen(self):
        self.connections += 1
        if self.connections == 1:
            raise ConnectionError("Redis is restarting")
        yield {"type": "message", "data": self.message}
        await asyncio.sleep(60)


async def _connected() -> tuple[ConnectionManager, uuid.UUID, Socket]:
    manager, user_id, socket = ConnectionManager(), uuid.uuid4(), Socket()
    await manager.connect(user_id, socket)
    return manager, user_id, socket


async def test_without_redis_messages_still_reach_this_process():
    manager, user_id, socket = await _connected()
    await manager.send_to_user(user_id, {"type": "message"})
    assert socket.received == [{"type": "message"}]


async def test_sending_works_while_redis_is_away():
    manager, user_id, socket = await _connected()
    manager._redis = RestartingRedis(user_id)
    await manager.send_to_user(user_id, {"type": "message"})
    assert socket.received == [{"type": "message"}]


async def test_live_messages_come_back_after_redis_does(monkeypatch):
    manager, user_id, socket = await _connected()
    fake = RestartingRedis(user_id)
    monkeypatch.setattr(module.redis, "from_url", lambda *_, **__: fake)
    await manager.start_pubsub()
    try:
        for _ in range(30):
            if socket.received:
                break
            await asyncio.sleep(0.1)
        assert socket.received == [{"type": "message"}]
    finally:
        await manager.stop_pubsub()


class Server:
    """One Redis for several processes, which can go away and come back."""

    def __init__(self) -> None:
        self.up = True
        self.listeners: set[asyncio.Queue] = set()
        self.sets: dict[str, dict[str, float]] = {}

    def stop(self) -> None:
        self.up = False
        for queue in self.listeners:
            queue.put_nowait(None)
        self.listeners.clear()

    def client(self, *_, **__) -> "Client":
        return Client(self)


class Client:
    def __init__(self, server: Server) -> None:
        self.server, self.queue = server, asyncio.Queue()

    def pubsub(self) -> "Client":
        return Client(self.server)

    async def subscribe(self, *_) -> None:
        self._check()
        self.server.listeners.add(self.queue)

    async def publish(self, _, data: str) -> None:
        self._check()
        for queue in self.server.listeners:
            queue.put_nowait(data)

    async def listen(self):
        while (data := await self.queue.get()) is not None:
            yield {"type": "message", "data": data}
        raise ConnectionError("Connection closed by server.")

    async def aclose(self) -> None:
        self.server.listeners.discard(self.queue)

    def pipeline(self, **_) -> "Client":
        return self

    async def execute(self) -> None:
        self._check()

    def zadd(self, key: str, members: dict[str, float]) -> None:
        self.server.sets.setdefault(key, {}).update(members)

    def expire(self, *_) -> None: ...

    async def zrem(self, key: str, member: str) -> None:
        self._check()
        self.server.sets.get(key, {}).pop(member, None)

    async def zcount(self, key: str, low: float, _) -> int:
        self._check()
        return sum(score >= low for score in self.server.sets.get(key, {}).values())

    def _check(self) -> None:
        if not self.server.up:
            raise ConnectionError("Redis is away")


async def _two_processes(monkeypatch, server: Server):
    """The sender is connected to the first, the receiver to the second."""
    monkeypatch.setattr(module, "RECONNECT_SECONDS", 0.02)
    monkeypatch.setattr(module, "CATCH_UP_SECONDS", 0.1)
    monkeypatch.setattr(module.redis, "from_url", server.client)
    here, there, socket, user_id = ConnectionManager(), ConnectionManager(), Socket(), uuid.uuid4()
    await there.connect(user_id, socket)
    await here.start_pubsub()
    await there.start_pubsub()
    return here, there, socket, user_id


async def _soon(condition) -> bool:
    for _ in range(100):
        if condition():
            return True
        await asyncio.sleep(0.02)
    return False


async def test_a_message_sent_while_redis_is_away_reaches_the_other_process_later(monkeypatch):
    server = Server()
    here, there, socket, user_id = await _two_processes(monkeypatch, server)
    sender = Socket()
    await here.connect(user_id, sender)
    try:
        await here.send_to_user(user_id, {"type": "message", "n": 1})
        assert await _soon(lambda: len(socket.received) == 1)
        server.stop()
        for n in (2, 3):
            await here.send_to_user(user_id, {"type": "message", "n": n})
        await here.send_to_user(user_id, {"type": "typing"})
        assert [d.get("n") for d in sender.received] == [1, 2, 3, None]
        await asyncio.sleep(0.1)
        assert len(socket.received) == 1
        server.up = True
        assert await _soon(lambda: len(socket.received) == 3)
        assert await _soon(lambda: here._catching_up.done())
        await here.send_to_user(user_id, {"type": "message", "n": 4})
        assert await _soon(lambda: len(socket.received) == 4)
        # In order, each once, and nobody is shown as typing long after they stopped.
        assert [d["n"] for d in socket.received] == [1, 2, 3, 4]
        assert [d.get("n") for d in sender.received] == [1, 2, 3, None, 4]
    finally:
        await here.stop_pubsub()
        await there.stop_pubsub()


async def test_a_process_that_starts_without_redis_joins_later(monkeypatch):
    server = Server()
    server.up = False
    here, there, socket, user_id = await _two_processes(monkeypatch, server)
    try:
        server.up = True
        assert await _soon(lambda: here._subscribed.is_set() and there._subscribed.is_set())
        await here.send_to_user(user_id, {"type": "message"})
        assert await _soon(lambda: socket.received == [{"type": "message"}])
    finally:
        await here.stop_pubsub()
        await there.stop_pubsub()


async def test_everybody_knows_who_is_online(monkeypatch):
    server = Server()
    here, there, socket, user_id = await _two_processes(monkeypatch, server)
    try:
        # Connected to `there` before it had Redis, so this also shows that it catches up.
        assert await here.is_online(user_id) and await there.is_online(user_id)
        assert not await here.is_online(uuid.uuid4())

        second = Socket()
        await there.connect(user_id, second)
        there.disconnect(user_id, second)
        await asyncio.sleep(0.05)
        assert await here.is_online(user_id), "one of two tabs is still open"

        there.disconnect(user_id, socket)
        await asyncio.sleep(0.05)
        assert not await here.is_online(user_id)
    finally:
        await here.stop_pubsub()
        await there.stop_pubsub()


async def test_a_crashed_process_is_forgotten(monkeypatch):
    server = Server()
    here, there, _, user_id = await _two_processes(monkeypatch, server)
    try:
        now = module.time.time()
        monkeypatch.setattr(module.time, "time", lambda: now + module.ONLINE_SECONDS + 1)
        assert not await here.is_online(user_id)
        await there.sweep()
        assert await here.is_online(user_id), "the heartbeat renews it"
    finally:
        await here.stop_pubsub()
        await there.stop_pubsub()


async def test_nobody_is_called_online_while_redis_is_away(monkeypatch):
    server = Server()
    here, there, _, user_id = await _two_processes(monkeypatch, server)
    try:
        server.stop()
        assert not await here.is_online(user_id)
        assert await there.is_online(user_id), "its own connections it always knows"
    finally:
        await here.stop_pubsub()
        await there.stop_pubsub()
