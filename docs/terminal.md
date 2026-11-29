---
title: Terminal
description: Themes, split panes across servers and one-click app installs.
icon: DeveloperTerminal
keywords: split pane theme font xterm apps install
---

A real SSH terminal powered by xterm.js, with full colour, keyboard and mouse support. Sessions keep running when you switch tabs or pages, and reconnect on their own after a network blip.

## Split panes

Run several shells side by side, even on different servers, to compare them or work on two at once.

![Split terminal with two servers](../images/23-split-terminal.png "Oracle and another Linux server in one split.")

- Use the **split right** and **split down** buttons in the terminal toolbar, then choose *this server* or any other saved server.
- Or right-click the server's tab and use **Split terminal right / down**.
- Drag the divider to resize. Use **Stack** / **Side by side** in the toolbar to switch the layout.
- Each pane is its own shell. Close one with its <kbd>✕</kbd>.
- When panes mix servers, each shows a small label with the server's name and address.

Panes belong to the tab you opened them in: closing that tab closes them. Your split layout is saved and comes back after a reload.

## Themes and fonts

Pick from 15 themes (Dracula, Monokai, Nord, Tokyo Night and more), 6 monospace fonts and sizes from 12 to 20px. Open the appearance panel from the terminal toolbar, or use the **Terminal** section of [Settings](./settings.md). Changes apply to every open terminal immediately.

## One-click app installs

The **Apps** button opens a catalogue of popular self-hosted apps: databases, CMSs, storage, security and DevOps tools. Fill in the few options an app needs and TermLoop runs its install script in the active pane.

> [!TIP]
> With split panes, installs go to the pane you clicked last (marked with a thin amber line).
