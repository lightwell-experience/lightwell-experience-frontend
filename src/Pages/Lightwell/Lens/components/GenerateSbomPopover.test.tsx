import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import GenerateSbomPopover from './GenerateSbomPopover';

describe('GenerateSbomPopover', () => {
  it('explains how to generate Maven and Python SBOMs', async () => {
    render(<GenerateSbomPopover />);

    expect(screen.queryByRole('heading', { name: 'Generate an SBOM' })).not.toBeInTheDocument();

    await userEvent.click(screen.getByRole('button', { name: 'How to generate an SBOM' }));

    expect(await screen.findByRole('heading', { name: 'Generate an SBOM' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Java (Maven)' })).toBeInTheDocument();
    expect(
      screen.getByText('mvn org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom'),
    ).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Show content' })).not.toBeInTheDocument();
    expect(screen.getByText(/target\/bom\.json/)).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Python' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Syft' })).toHaveAttribute(
      'href',
      'https://oss.anchore.com/docs/guides/sbom/getting-started/',
    );
    expect(
      screen.getByText('syft scan dir:.venv -o cyclonedx-json=sbom.cdx.json'),
    ).toBeInTheDocument();
    expect(screen.getByText(/direct and transitive dependencies/)).toBeInTheDocument();
    expect(screen.getByText('sbom.cdx.json', { selector: 'strong' })).toBeInTheDocument();
  });
});
