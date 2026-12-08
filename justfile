# brain-view: Memory > Brain for arra Studio.  `just` lists the recipes.
# ORACLE_URL: the arra server (default http://localhost:47778).
oracle := env_var_or_default("ORACLE_URL", "http://localhost:47778")
export PATH := env_var("HOME") + "/.cargo/bin:" + env_var("PATH")
plugins := env_var_or_default("ARRA_PLUGINS", env_var("HOME") + "/.arra/plugins")

default:
    @just --list

# build brain_layout.wasm (needs: rustup target add wasm32-unknown-unknown)
build:
    ./wasm/build.sh

# byte-equality tests: wasm = JS = the layout before WebAssembly
test:
    bun test

# the same tests on a real brain: a saved GET /api/map3d body (see `just map3d`)
test-real file="map3d.json":
    BRAIN_MAP3D={{file}} bun test

# save this server's map3d body for test-real
map3d out="map3d.json":
    curl -sL {{oracle}}/api/v1/map3d -o {{out}} && ls -l {{out}}

# syntax-check every page module
check:
    for f in *.mjs; do node --check "$f" || exit 1; done; echo "ok: $(ls *.mjs | wc -l | tr -d ' ') modules"

# copy this checkout into arra's plugin folder (a no-op when it already is that folder)
install:
    #!/usr/bin/env bash
    set -euo pipefail
    dest="{{plugins}}/brain-view"
    if [ "$(cd "$dest" 2>/dev/null && pwd -P)" = "$(pwd -P)" ]; then echo "already installed here: $dest"; exit 0; fi
    mkdir -p "$dest"
    rsync -a --exclude .git --exclude node_modules --exclude 'wasm/target' ./ "$dest/"
    echo "installed: $dest (arra picks it up without a restart)"

# colour mode: project | concept | month (the plugin's own setting, as the Plugins page sets it)
mode name:
    curl -sL -X POST {{oracle}}/api/plugins/catalog/brain-view -H 'content-type: application/json' -d '{"config":{"mode":"{{name}}"}}' -o /dev/null -w '%{http_code}\n'
