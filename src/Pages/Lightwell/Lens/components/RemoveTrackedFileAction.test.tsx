import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useUpdateCoverageReportSessionMutation } from 'services/Lightwell/CoverageReportsQueries';
import { defaultCoverageReportSessions, ReactQueryTestWrapper } from 'testingHelpers';
import RemoveTrackedFileAction from './RemoveTrackedFileAction';

jest.mock('services/Lightwell/CoverageReportsQueries', () => ({
  useUpdateCoverageReportSessionMutation: jest.fn(),
}));
const mockNotify = jest.fn();
jest.mock('Hooks/useNotification', () => () => ({ notify: mockNotify }));
jest.mock('Hooks/useErrorNotification', () => () => jest.fn());

const mockMutate = jest.fn();
const session = defaultCoverageReportSessions[0];

describe('RemoveTrackedFileAction', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    (useUpdateCoverageReportSessionMutation as jest.Mock).mockReturnValue({
      mutate: mockMutate,
      isPending: false,
    });
  });

  const openRemoveDialog = async () => {
    render(<RemoveTrackedFileAction session={session} />, { wrapper: ReactQueryTestWrapper });
    await userEvent.click(
      screen.getByRole('button', { name: `Remove ${session.display_name} from tracked files` }),
    );
    return screen.getByRole('dialog', { name: /Remove from tracked files\?/ });
  };

  it('leaves tracking unchanged when the confirmation is canceled', async () => {
    const dialog = await openRemoveDialog();
    expect(dialog).toHaveTextContent(session.display_name);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancel' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockMutate).not.toHaveBeenCalled();
  });

  it('removes the file from tracked files only after confirmation', async () => {
    mockMutate.mockImplementationOnce((_vars, callbacks) => callbacks.onSuccess());
    const dialog = await openRemoveDialog();
    expect(mockMutate).not.toHaveBeenCalled();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Remove' }));
    expect(mockMutate).toHaveBeenCalledWith(
      { uuid: session.uuid, tracking_enabled: false },
      expect.any(Object),
    );
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(mockNotify).toHaveBeenCalledWith(
      expect.objectContaining({ title: 'File removed from tracked files' }),
    );
  });
});
