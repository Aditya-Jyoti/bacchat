import { keyboardOverlap } from '../KeyboardInset';

const ev = (screenY: number, height: number) => ({ endCoordinates: { screenX: 0, screenY, width: 400, height } });

describe('keyboardOverlap', () => {
  it('covers from the keyboard top to the bottom of the screen', () => {
    // The keyboard height can leave out the navigation bar under it; the top edge cannot.
    expect(keyboardOverlap(ev(500, 280), 800)).toBe(300);
  });
  it('falls back to the reported height when there is no position', () => {
    expect(keyboardOverlap(ev(0, 280), 800)).toBe(280);
  });
  it('is never negative', () => {
    expect(keyboardOverlap(ev(900, 0), 800)).toBe(0);
  });
});
