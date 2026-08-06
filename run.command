#!/bin/bash
# Double-click this file to generate everything and open the visualisation.
# (First time only: macOS may ask you to confirm it's OK to run.)

cd "$(dirname "$0")"

echo "Running A* search and generating house_tour_result.png ..."
python3 main.py

echo ""
echo "Generating data.js for the interactive visualisation ..."
python3 generate_visualization.py

echo ""
echo "Opening visualization.html ..."
open visualization.html

echo ""
echo "Done. You can close this window."
