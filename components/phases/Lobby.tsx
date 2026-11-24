import { InvitePanel, PlayersPanel, SettingsPanel, SettingsSummary, StartButton } from '@/components/lobby';
import type { Game, Player } from '@/lib/types';

type Props = { game: Game; players: Player[]; me: Player; colors: Record<string, string> };

export function Lobby(props: Props) {
  const { game } = props;
  return (
    <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
      <div className="space-y-5">
        <InvitePanel game={game} />
        <PlayersPanel {...props} />
      </div>
      <div className="space-y-5">
        <SettingsPanel game={game} me={props.me} />
        <div className="space-y-3 text-center">
          <SettingsSummary game={game} />
          <StartButton {...props} label="Roll the dice!" />
        </div>
      </div>
    </div>
  );
}
