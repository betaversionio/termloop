# OS logos

Shown on server cards and rows by `OsIcon` (`src/features/servers/components/os-icon.tsx`), matched from a server's detected `systemInfo` (`/etc/os-release` `ID`, or `uname -s`).

- ubuntu: the simple-icons mark in white on an orange (#E95420) rounded square, made to fill the avatar block.
- Coloured logos: [devicon](https://github.com/devicons/devicon) 2.18.0 (`<name>-original.svg`), MIT.
- alpine, freebsd, manjaro, popos, openbsd, netbsd, endeavouros, void, elementary, zorin: [simple-icons](https://github.com/simple-icons/simple-icons) 16.39.0, CC0, filled with the brand's hex from simple-icons.
- apple, linux, slackware, suse: single-colour (black) logos, drawn as a CSS mask in the text colour so they show in light and dark mode.

All logos are trademarks of their owners and are used only to identify the OS.
