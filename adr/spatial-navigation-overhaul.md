# Issue: Norigin Spatial Navigation

Norigin Spatial Navigation introduce a lot of complexity when writing components and ui in general

## Decision

Create a custom fitted spatial navigation library that base itself on [css-spatial-nav-1 draft](https://drafts.csswg.org/css-spatial-nav-1/) from the csswg.

## Status

Invalidate [spatial-navigation](./spatial-navigation.md)

Implemented.

- 2026-12-07 — First implementation recorded in [`e3e5bbd`](https://github.com/BevyOnYourTV/Main_app/commit/e3e5bbdb73757b0766a066965162af2d1cee8a32).

## Group

Interaction and accessibility

## Assumptions
Time frame for project developement : 12 weeks   
Time left at the time of the decision : 6 weeks

## Constraints

Attach the focus ref to the interactive DOM element. Use data attributes for spatial focus state and keep native `:focus-visible` styles.

## Positions

1. Create a spatial navigation library from scratch
2. Use another existing spatial navigation library  

## Argument

### Position 1 :
- After implementing Spatial Navigation with Norigin Spatial Navigation Raphael now has a good idea of how the whole thing should work
- The features required in the spatial navigation library are minimal, the inputs to be handled are the following :
  - up | down | left | right | enter

### Posituion 2 :
- using a pre-existing navigation library has the risk of posing excatly the same problem as Norigin Spatial Navigation : being over-engineered for our use case

## Implications

A documentation needs to be created alongside the library so all members of the project can use it independently.

## Related decisions

## Related requirements

Support controller and keyboard navigation.

## Related artifacts


## Related principles

## Notes

