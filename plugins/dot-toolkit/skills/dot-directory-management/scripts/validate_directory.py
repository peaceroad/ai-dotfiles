#!/usr/bin/env python3
"""Read-only structural validation for a dot directory pair (schema version 1)."""

import argparse
import json
import stat
import unicodedata
from decimal import Decimal, DecimalException
from pathlib import Path


def object_without_duplicates(pairs):
    result = {}
    for key, value in pairs:
        if key in result:
            raise ValueError("duplicate JSON object key")
        result[key] = value
    return result


def reject_constant(_value):
    raise ValueError("non-JSON numeric constant")


def valid_text(value, identifier=False):
    if not isinstance(value, str) or not value or value.strip() != value:
        return False
    if any(unicodedata.category(char) == "Cc" for char in value):
        return False
    return not identifier or not any(char.isspace() for char in value)


def validate_pair(myself, directory):
    """Return structural errors and unknown-field warnings; never alter inputs."""
    errors, warnings = [], []

    def fields(value, allowed, path):
        if not isinstance(value, dict):
            errors.append(f"{path}: expected object")
            return False
        if value.keys() - allowed:
            warnings.append(f"{path}: unknown fields; preserve without interpreting")
        return True

    def version(value, path):
        if type(value.get("schema_version")) is not int or value["schema_version"] != 1:
            errors.append(f"{path}: schema_version must be integer 1")

    def text_field(value, key, path, identifier=False):
        if not valid_text(value.get(key), identifier):
            errors.append(f"{path}.{key}: invalid or missing string")
            return False
        return True

    self_id = None
    if fields(myself, {"schema_version", "self_id"}, "myself.json"):
        version(myself, "myself.json")
        if text_field(myself, "self_id", "myself.json", identifier=True):
            self_id = myself["self_id"]

    ids = set()
    if not fields(directory, {"schema_version", "dots"}, "dots.json"):
        return errors, warnings
    version(directory, "dots.json")
    records = directory.get("dots")
    if not isinstance(records, list):
        errors.append("dots.json.dots: expected array")
        return errors, warnings
    for index, record in enumerate(records):
        path = f"dots.json.dots[{index}]"
        if not fields(record, {"id", "display_name", "location", "routes"}, path):
            continue
        if text_field(record, "id", path, identifier=True):
            if record["id"] in ids:
                errors.append(f"{path}.id: duplicate participant ID")
            ids.add(record["id"])
        text_field(record, "display_name", path)
        if "location" in record:
            text_field(record, "location", path)
        routes = record.get("routes", [])
        if not isinstance(routes, list):
            errors.append(f"{path}.routes: expected array")
            continue
        seen_routes = set()
        for route_index, route in enumerate(routes):
            route_path = f"{path}.routes[{route_index}]"
            if not fields(route, {"kind", "target"}, route_path):
                continue
            kind = route.get("kind")
            valid_kind = isinstance(kind, str) and kind in {"github", "task", "conversation"}
            if not valid_kind:
                errors.append(f"{route_path}.kind: unsupported or missing route kind")
            if text_field(route, "target", route_path) and valid_kind:
                key = (kind, route["target"])
                if key in seen_routes:
                    errors.append(f"{route_path}: duplicate route")
                seen_routes.add(key)
    if self_id is not None and self_id not in ids:
        errors.append("myself.json.self_id: no matching dot record")
    return errors, warnings


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("directory", type=Path, help="directory containing myself.json and dots.json")
    args = parser.parse_args()
    values = []
    read_errors = []
    for name in ("myself.json", "dots.json"):
        try:
            path = args.directory / name
            if not stat.S_ISREG(path.stat().st_mode):
                read_errors.append(f"ERROR {name}: expected regular file")
                continue
            with path.open(encoding="utf-8") as handle:
                values.append(json.load(handle, object_pairs_hook=object_without_duplicates,
                                        parse_float=Decimal, parse_constant=reject_constant))
        except MemoryError:
            # A resource limit does not establish that the JSON is invalid.
            read_errors.append(f"ERROR {name}: insufficient memory to read JSON")
        except (OSError, UnicodeError, ValueError, DecimalException, RecursionError) as error:
            # Never echo file contents, unknown fields, IDs, destinations, or parser excerpts.
            read_errors.append(f"ERROR {name}: cannot read valid JSON ({type(error).__name__})")
    if read_errors:
        print("\n".join(read_errors))
        return 1
    errors, warnings = validate_pair(*values)
    for warning in warnings:
        print(f"WARNING {warning}")
    for error in errors:
        print(f"ERROR {error}")
    if errors:
        return 1
    print("VALID schema_version 1 pair (structure only; not identity, permission or reachability)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
