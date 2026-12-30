/** Budget screens (Budget home, Categories, Activity, Budget planning) and Today have no floating buttons; the assistant floats everywhere else. */
const BUDGET_TABS = new Set(['dashboard', 'variable', 'transactions', 'budget', 'today']);
export const showsAssistant = (tab: string) => !BUDGET_TABS.has(tab);
