import type { SpatialNavigation } from '@platform/spatial-navigation';
import type { ServerEventPayloads } from '@platform/server-connector';


export function handleNavigation(navigation: SpatialNavigation, payload: ServerEventPayloads['screen:command']) {
    if (!payload.command) { return }

    switch (payload.command) {
      case 'up':
      case 'down':
      case 'left':
      case 'right':
        navigation.move(payload.command);
        break;

      case 'confirm':
        navigation.confirm();
        break;

      case 'back': {
        const modal = document.querySelector<HTMLDialogElement>('dialog:modal')
        if (modal) modal.requestClose()
        else navigation.goBack()
        break;
      }
    }
  }
