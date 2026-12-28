"""Prints the whole API as sorted lines, one per endpoint, parameter, field and allowed value."""

from app.main import app

spec = app.openapi()
lines: set[str] = set()


def kind(schema: dict) -> str:
    if "$ref" in schema:
        return schema["$ref"].rsplit("/", 1)[1]
    if "anyOf" in schema:
        return " or ".join(sorted(kind(s) for s in schema["anyOf"]))
    if schema.get("type") == "array":
        return f"list of {kind(schema.get('items', {}))}"
    return str(schema.get("const") or schema.get("format") or schema.get("type") or "any")


def body(content: dict) -> str:
    return ", ".join(kind(c.get("schema", {})) for c in content.values())


for path, methods in spec["paths"].items():
    for method, operation in methods.items():
        name = f"{method.upper()} {path}"
        lines.add(name)
        for p in operation.get("parameters", []):
            if p["in"] != "query":  # the path shows its own, and sessions are described in Architecture.md
                continue
            lines.add(f"{name} ?{p['name']} {kind(p['schema'])}{' required' if p.get('required') else ''}")
        if "requestBody" in operation:
            lines.add(f"{name} takes {body(operation['requestBody']['content'])}")
        for status, response in operation["responses"].items():
            if status != "422":
                lines.add(f"{name} answers {status} {body(response.get('content', {}))}".rstrip())
for name, schema in spec["components"]["schemas"].items():
    for value in schema.get("enum", []):
        lines.add(f"{name} = {value}")
    for field, detail in schema.get("properties", {}).items():
        lines.add(f"{name}.{field} {kind(detail)}{' required' if field in schema.get('required', []) else ''}")
print("\n".join(sorted(lines)))
