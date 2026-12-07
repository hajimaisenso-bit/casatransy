# Pilot runtime qualification

The probe runs the recovered pilot directly through SUMO and observes the process with TraCI. It checks the archive, member and road-network hashes and stages the original configuration layout in a temporary directory. It leaves the evidence files intact.

Use a separate environment for the pinned runtime:

```bash
python3 -m venv /tmp/casatransit-sumo-runtime
/tmp/casatransit-sumo-runtime/bin/pip install -r engine/requirements-sumo.txt
/tmp/casatransit-sumo-runtime/bin/python engine/simulation/probe_pilot.py \
  engine/artifacts/research-source/pilot-0d0238338b170003.zip \
  engine/artifacts/research-source/roads_targeted.net.xml \
  --sumo /tmp/casatransit-sumo-runtime/bin/sumo --seconds 120
```

The JSON report contains speed in m/s, WGS84 position, native stop identifiers and actual native-stop departure time on the simulation clock. Native stops can include dwell and rotation boundaries. Associate them with exact trip executions and service occurrences before using them in the operator inspector.

The recovered configuration specifies seed 51002, a one-second step and an end at 8,340 seconds. The separate 73B validation report ends at 10,800 seconds and its observation file ends at 5,525 seconds. This probe runs the recovered configuration and establishes executable inputs and readable observations. Archive parity and the Spring-owned approved launch remain open.
