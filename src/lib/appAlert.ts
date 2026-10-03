export type AppAlertButtonStyle = 'default' | 'cancel' | 'destructive';

export type AppAlertButton = {
  text: string;
  style?: AppAlertButtonStyle;
  onPress?: () => void | Promise<void>;
};

export type AppAlertIcon =
  | 'cast'
  | 'record'
  | 'success'
  | 'danger'
  | 'warning'
  | 'info'
  | 'share'
  | 'trash';

export type AppAlertOptions = {
  title: string;
  message?: string;
  buttons?: AppAlertButton[];
  icon?: AppAlertIcon;
};

type Listener = (options: AppAlertOptions | null) => void;

let listener: Listener | null = null;

export function setAppAlertListener(next: Listener | null) {
  listener = next;
}

function inferIcon(title: string, buttons?: AppAlertButton[]): AppAlertIcon {
  const t = title.toLowerCase();
  if (buttons?.some((b) => b.style === 'destructive')) {
    if (t.includes('delete') || t.includes('διαγραφ')) return 'trash';
    return 'warning';
  }
  if (
    t.includes('chromecast') ||
    t.includes('cast') ||
    t.includes('μετάδοση')
  ) {
    return 'cast';
  }
  if (t.includes('saved') || t.includes('αποθηκ')) {
    return 'success';
  }
  if (
    t.includes('record') ||
    t.includes('εγγραφ') ||
    t.includes('recording')
  ) {
    return 'record';
  }
  if (t.includes('share') || t.includes('κοιν')) return 'share';
  return 'info';
}

/** Drop-in replacement for React Native `Alert.alert` with branded UI. */
export function showAlert(
  title: string,
  message?: string,
  buttons?: AppAlertButton[],
  icon?: AppAlertIcon,
) {
  const resolvedButtons =
    buttons && buttons.length > 0 ? buttons : [{ text: 'OK', style: 'default' as const }];

  listener?.({
    title,
    message,
    buttons: resolvedButtons,
    icon: icon ?? inferIcon(title, resolvedButtons),
  });
}

export function hideAlert() {
  listener?.(null);
}
