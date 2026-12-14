// This list mirrors the lazy(() => import(...)) imports in main.tsx:
// ./components/HelpGuide.tsx, ./components/BattleLog.tsx, ./components/HomeScreen.tsx,
// ./components/NewGameScreen.tsx, ./components/JoinScreen.tsx, ./components/GameMenu.tsx,
// ./components/setup/SetupScreen.tsx, ./components/play/PlayScreen.tsx,
// ./components/DebriefScreen.tsx, ./components/map/PlayMap.tsx.
export async function warmAppModules(): Promise<void> {
  await Promise.all([
    import('../components/HelpGuide.tsx'),
    import('../components/BattleLog.tsx'),
    import('../components/HomeScreen.tsx'),
    import('../components/NewGameScreen.tsx'),
    import('../components/JoinScreen.tsx'),
    import('../components/GameMenu.tsx'),
    import('../components/setup/SetupScreen.tsx'),
    import('../components/play/PlayScreen.tsx'),
    import('../components/DebriefScreen.tsx'),
    import('../components/map/PlayMap.tsx'),
    // Heavy components imported statically by main.tsx.
    import('../components/ShipCard.tsx'),
    import('../components/RulesProfileEditor.tsx'),
    import('../components/ErrorBoundary.tsx'),
    import('../components/AppHeader.tsx'),
    import('../components/LegalNotice.tsx'),
    import('../components/ground/StarGruntView.tsx'),
    import('../components/ground/DirtsideView.tsx'),
    import('../components/ActionBar.tsx'),
  ]);
}
