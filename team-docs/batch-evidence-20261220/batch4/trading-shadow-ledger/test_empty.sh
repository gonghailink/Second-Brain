#!/bin/sh
set -e
python3 backtest.py ledger.csv | grep -q EMPTY_LEDGER
python3 backtest.py ledger_template.csv
 echo TEST_OK
