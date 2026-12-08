const INTRO_COMPLETED_KEY = 'polkadot_intro_completed';

function readCompleted(): boolean {
  try {
    return localStorage.getItem(INTRO_COMPLETED_KEY) === 'true';
  } catch (error) {
    console.warn('[intro] could not read whether the intro was completed', error);

    return false;
  }
}

function writeCompleted(): void {
  try {
    localStorage.setItem(INTRO_COMPLETED_KEY, 'true');
  } catch (error) {
    console.warn('[intro] could not record that the intro was completed', error);
  }
}

function clearCompleted(): void {
  try {
    localStorage.removeItem(INTRO_COMPLETED_KEY);
  } catch (error) {
    console.warn('[intro] could not clear whether the intro was completed', error);
  }
}

export const introRepository = {
  readCompleted,
  writeCompleted,
  clearCompleted,
};
