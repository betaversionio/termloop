#!/bin/sh
set -e

# `exec` replaces this shell with the node process (instead of running it as a child),
# so it becomes PID 1 itself and receives SIGTERM/SIGINT directly from `docker stop` —
# a plain shell-form CMD would leave the shell as PID 1 and swallow those signals,
# forcing Docker to wait out the full stop timeout and SIGKILL the container instead.
#
# --host 0.0.0.0: inside a container TermLoop must listen on all interfaces to be reachable
# through the published port. Requests from outside the container then need the access
# token (printed in `docker logs`, kept in the volume at ~/.termloop/auth-token, or set
# your own with -e TERMLOOP_TOKEN=...).
exec npx --yes termloop --no-open --host 0.0.0.0 --port "${PORT:-3721}"
