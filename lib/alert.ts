import { Alert, Platform, type AlertButton } from 'react-native';

/**
 * Cross-platform alert.
 *
 * react-native-web's Alert.alert is a no-op, so on web confirmations such as
 * "Delete account" would silently do nothing. On web this maps the native
 * Alert API onto window.alert / window.confirm; on iOS and Android it calls
 * Alert.alert unchanged.
 */
export function showAlert(title: string, message?: string, buttons?: AlertButton[]): void {
  if (Platform.OS !== 'web' || typeof window === 'undefined') {
    Alert.alert(title, message, buttons);
    return;
  }

  const text = message ? title + '\n\n' + message : title;

  if (!buttons || buttons.length === 0) {
    window.alert(text);
    return;
  }

  if (buttons.length === 1) {
    window.alert(text);
    buttons[0].onPress?.();
    return;
  }

  // Treat the first cancel-styled button (or the first button) as "Cancel".
  const cancelIndex = Math.max(
    0,
    buttons.findIndex((b) => b.style === 'cancel'),
  );
  const cancelButton = buttons[cancelIndex];
  const actionButtons = buttons.filter((_, i) => i !== cancelIndex);

  if (actionButtons.length === 1) {
    if (window.confirm(text)) {
      actionButtons[0].onPress?.();
    } else {
      cancelButton.onPress?.();
    }
    return;
  }

  // More than two buttons: let the user pick by number.
  const options = actionButtons.map((b, i) => (i + 1) + '. ' + (b.text ?? '')).join('\n');
  const answer = window.prompt(text + '\n\n' + options + '\n\n(' + (cancelButton.text ?? 'Cancel') + ': leave empty)');
  const choice = answer ? actionButtons[parseInt(answer, 10) - 1] : undefined;
  if (choice) {
    choice.onPress?.();
  } else {
    cancelButton.onPress?.();
  }
}
