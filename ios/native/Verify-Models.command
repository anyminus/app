#!/usr/bin/env bash
# Offline model checks only; use Xcode for the Apple SDK and native tests.
set -euo pipefail
cd "$(dirname "$0")"
[[ "$(uname -s)" == Linux ]] || { echo 'Use Xcode tests on macOS; this harness targets Linux Swift.' >&2; exit 2; }
command -v swiftc >/dev/null
command -v python3 >/dev/null
WORK=$(mktemp -d)
trap 'rm -rf -- "$WORK"' EXIT
swiftc --version
swiftc -frontend -parse App/*.swift Tests/ContractTests.swift
swiftc -swift-version 5 -enable-testing -emit-library -emit-module \
    -module-name AnyMinus -emit-module-path "$WORK/AnyMinus.swiftmodule" \
    App/Models.swift -o "$WORK/libAnyMinus.so"
python3 - "$WORK/main.swift" <<'PY'
import pathlib, re, sys
source = pathlib.Path('Tests/ContractTests.swift').read_text(encoding='utf-8')
all_names = re.findall(r'^\s*func\s+(test\w+)\s*\(', source, re.M)
names = re.findall(r'^\s*func\s+(test[A-Za-z0-9_]+)\s*\(\)\s*(?:throws\s*)?\{', source, re.M)
if not names or names != all_names or len(names) != len(set(names)):
    raise SystemExit('Unsupported or duplicate XCTest method; update the harness explicitly.')
entries = ',\n'.join(f'    ("{name}", ContractTests.{name})' for name in names)
pathlib.Path(sys.argv[1]).write_text('import XCTest\nlet tests: [(String, (ContractTests) -> () throws -> Void)] = [\n' + entries + '\n]\nXCTMain([testCase(tests)])\n', encoding='utf-8')
print(f'Discovered {len(names)} model tests')
PY
swiftc -swift-version 5 -I "$WORK" -L "$WORK" -lAnyMinus \
    Tests/ContractTests.swift "$WORK/main.swift" -o "$WORK/model-tests"
LD_LIBRARY_PATH="$WORK${LD_LIBRARY_PATH:+:$LD_LIBRARY_PATH}" "$WORK/model-tests"
echo 'Model checks complete. Apple SDK compilation and device acceptance are NOT covered.'
