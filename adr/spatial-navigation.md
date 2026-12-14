# Issue: Support spatial navigation with native controls

The project require the web interface known as the **console** to be navigable with a mobile phone known as the **contoller**.

## Decision

Use Norigin Spatial Navigation for directional focus and activation. Keep native links for navigation and buttons for actions, with visible styling for both browser focus and spatial focus.

## Status

Invalidated.

- 2026-11-03 — First implementation recorded in [`e52aafb`](https://github.com/BevyOnYourTV/Main_app/commit/e52aafb5792a6d65d2b1a1d53f53509f9a01de75).
- 2026-11-16 — Confirmed when the implementation reached `main` in [`8a1d210`](https://github.com/BevyOnYourTV/Main_app/commit/8a1d210d5c0b3ad18d1b5d8d37154fa4733a9785).
- 2026-12-07 — [spatial-navigation-overhaul](./spatial-navigation-overhaul.md) invalidates this AD.

## Group

Interaction and accessibility

## Assumptions
Time frame for project developement : 12 weeks   
Time left at the time of the decision : 11 weeks

## Constraints

Attach the focus ref to the interactive DOM element. Use data attributes for spatial focus state and keep native `:focus-visible` styles.

## Positions

1. Create a spatial navigation library from scratch
2. Use an existing spatial navigation library  
    2.1 Use Norigin Spatial Navigation
    2.2 Use js-spatial-navigation

## Argument

### Position 1 :
- nobody in the group has prior expirience in spatial navigation and how it should or could be implemented

### Posituion 2 :
- using a pre-existing navigation library allow other components of the project to interact with it without waiting on a pending developement

### Position 2.1 / 2.2 :
- Norigin Spatial Navigation seems to be the most popular / widely used option out of them
- Norigin SN also support react out of the box and has extensive documentation

## Implications

Components can respond to directional focus and remote confirmation while retaining native click and keyboard behavior.

## Related decisions

## Related requirements

Support controller and keyboard navigation.

## Related artifacts

[`apps/web/src/console/components/SpatialLinkButton.tsx`](https://github.com/BevyOnYourTV/Main_app/blob/e52aafb5792a6d65d2b1a1d53f53509f9a01de75/apps/web/src/console/components/SpatialLinkButton.tsx) · [`apps/web/AGENTS.md`](https://github.com/BevyOnYourTV/Main_app/blob/f17489f72af58d52d43f9e360936a6e7cdb08a9a/apps/web/AGENTS.md)

## Related principles

## Notes

First supporting commit [`e52aafb`](https://github.com/BevyOnYourTV/Main_app/commit/e52aafb5792a6d65d2b1a1d53f53509f9a01de75). [`f17489f`](https://github.com/BevyOnYourTV/Main_app/commit/f17489f72af58d52d43f9e360936a6e7cdb08a9a) applied the navigation pattern to the main menu and settings.
