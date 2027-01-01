#!/bin/sh
# Copies the game from ../firehouse into the app. Xcode runs this on every build, so the app always has the newest game.
# usage: copy-game.sh <where the game folder goes>
set -e
cd "$(dirname "$0")/../firehouse"
rm -rf "$1/game"
mkdir -p "$1/game"
cp -R index.html styles.css engine.js three.min.js flame.jpg smoke.png js intro fonts pics "$1/game/"
