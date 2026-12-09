/** Opens the competition dialog (CompetitionDialog.vue, rendered once in App.vue). */
import { reactive } from 'vue';

export const competitionEditor = reactive<{ open: boolean; competitionId: string | null; focus: 'name' | 'officials' }>({
  open: false,
  competitionId: null,
  focus: 'name',
});

/** competitionId null = new competition. focus 'officials' scrolls to the officials list. */
export function editCompetition(competitionId: string | null, focus: 'name' | 'officials' = 'name') {
  Object.assign(competitionEditor, { open: true, competitionId, focus });
}
