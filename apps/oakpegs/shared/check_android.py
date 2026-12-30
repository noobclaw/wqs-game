from pathlib import Path
import xml.etree.ElementTree as ET

reports = [ET.parse(file).getroot() for file in Path("app/build/test-results/testDebugUnitTest").glob("TEST-*.xml")]
assert sum(int(s.get("tests")) for s in reports)>=5
assert all(int(s.get(k))==0 for s in reports for k in ("failures","skipped","errors"))
assert any("ShellTest" in s.get("name") for s in reports)
