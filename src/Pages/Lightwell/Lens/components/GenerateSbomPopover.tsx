import contentStyles from '@patternfly/react-styles/css/components/Content/content';

import { LwButton, LwClipboardCopy, LwContent, LwPopover } from 'kit/components/primitives';

const GENERATE_POM_SBOM_COMMAND = 'mvn org.cyclonedx:cyclonedx-maven-plugin:2.9.1:makeAggregateBom';
const GENERATE_PYTHON_SBOM_COMMAND = 'syft scan dir:.venv -o cyclonedx-json=sbom.cdx.json';

const GenerateSbomPopover = () => (
  <LwPopover
    hasAutoWidth
    maxWidth='40rem'
    position='right'
    hasHeader='Generate an SBOM'
    hasBody={
      <LwContent>
        <h3>Java (Maven)</h3>
        <p>
          From the directory that contains your <strong>pom.xml</strong>, run:
        </p>
        <div className={contentStyles.contentP}>
          <LwClipboardCopy isCode>{GENERATE_POM_SBOM_COMMAND}</LwClipboardCopy>
        </div>
        <p>
          Upload the generated <strong>target/bom.json</strong>.
        </p>
        <h3>Python</h3>
        <p>
          Install <a href='https://oss.anchore.com/docs/guides/sbom/getting-started/'>Syft</a> and
          install your project&apos;s dependencies into a virtual environment to include both direct
          and transitive dependencies. From your project directory, scan the environment (named{' '}
          <strong>.venv</strong> in this example):
        </p>
        <div className={contentStyles.contentP}>
          <LwClipboardCopy isCode>{GENERATE_PYTHON_SBOM_COMMAND}</LwClipboardCopy>
        </div>
        <p>
          Replace <strong>.venv</strong> with the path to your virtual environment, then upload the
          generated <strong>sbom.cdx.json</strong>.
        </p>
      </LwContent>
    }
    hasTrigger={
      <LwButton variant='link' isInline>
        How to generate an SBOM
      </LwButton>
    }
  />
);

export default GenerateSbomPopover;
