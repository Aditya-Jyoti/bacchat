/**
 * Keeps typed text above the on-screen keyboard. With edge-to-edge (Android 15+), the window no
 * longer shrinks for the keyboard (adjustResize has no effect), so the app pads its own bottom by
 * the part of the screen the keyboard covers. Screens get shorter and their scroll views bring the
 * focused field into view. The tab bar hides while the keyboard is up (useKeyboardOpen).
 */
import React, { useEffect, useState } from 'react';
import { Dimensions, Keyboard, Platform, View, type KeyboardEvent } from 'react-native';

/** Height of the screen the keyboard covers, 0 when it is closed. */
export function useKeyboardOverlap(): number {
  const [overlap, setOverlap] = useState(0);
  useEffect(() => {
    // Android only sends the Did events; iOS gets the Will events for a smoother move.
    const showEvt = Platform.OS === 'ios' ? 'keyboardWillShow' : 'keyboardDidShow';
    const hideEvt = Platform.OS === 'ios' ? 'keyboardWillHide' : 'keyboardDidHide';
    const show = Keyboard.addListener(showEvt, (e: KeyboardEvent) => setOverlap(keyboardOverlap(e, Dimensions.get('screen').height)));
    const hide = Keyboard.addListener(hideEvt, () => setOverlap(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);
  return overlap;
}

/** The covered height: from the keyboard's top edge to the bottom of the screen. */
export function keyboardOverlap(e: Pick<KeyboardEvent, 'endCoordinates'>, screenHeight: number): number {
  const { screenY, height } = e.endCoordinates;
  const fromTop = screenY > 0 ? screenHeight - screenY : 0;
  return Math.max(0, Math.round(Math.max(fromTop, height)));
}

export function useKeyboardOpen(): boolean {
  return useKeyboardOverlap() > 0;
}

export function KeyboardInset({ children }: { children: React.ReactNode }): React.JSX.Element {
  const overlap = useKeyboardOverlap();
  return <View style={{ flex: 1, paddingBottom: overlap }}>{children}</View>;
}
