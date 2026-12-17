import { useMemo, useState } from 'react';
import { useRemoteHook } from '@scalprum/react-core';
import { useFlag } from '@unleash/proxy-client-react';
import { CardBody, Content, Flex, PageSection, Switch } from '@patternfly/react-core';
import {
  LwPageHeader,
  PageChromeSlot,
  PageChromeSlots,
  PageTitleStack,
} from 'kit/components/assemblies';
import { LwButton, LwCard, LwPopover } from 'kit/components/primitives';
import { useAppContext } from 'middleware/AppContext';
import { isFeatureOn } from 'services/Features/FeatureApi';
import { useManifestUpload } from './hooks/useManifestUpload';
import AnalysisProgress from './components/AnalysisProgress';
import ManifestFormatPopover from './components/ManifestFormatPopover';
import GenerateSbomPopover from './components/GenerateSbomPopover';
import TrackedFilesTable from './components/TrackedFilesTable';
import FileUploadCard from '../components/FileUploadCard';
import { useLightwellRootPath } from '../../../Hooks/Lightwell/navigation/useLightwellRootPath';
import { ExclamationTriangleIcon } from '@patternfly/react-icons/dist/esm/icons/exclamation-triangle-icon';
import RhUiQuestionMarkCircleIcon from '@patternfly/react-icons/dist/esm/icons/rh-ui-question-mark-circle-icon';

const DROP_LAST_CHROME_SEGMENT_OPTIONS = { dropLastChromeSegment: true };

const ManifestUpload = () => {
  const { features } = useAppContext();
  const trackingAvailable = isFeatureOn(features?.lightwelllenscoveragetracking);

  const [trackUpload, setTrackUpload] = useState(true);
  const { uploadProps } = useManifestUpload(trackingAvailable ? trackUpload : undefined);
  const { step, reportUUID, file, fileError, processError, onDropAccepted, onAnalyze, onRetry } =
    uploadProps;
  const showProgress = step === 'uploading' || step === 'analyzing' || !!processError;

  const rootPath = useLightwellRootPath();
  const appBreadcrumbsEnabled = useFlag('platform.chrome.app-breadcrumbs');
  const breadcrumbs = useMemo(
    () => [{ pathname: `${rootPath}/lens`, title: 'Lightwell Lens' }],
    [rootPath],
  );

  useRemoteHook({
    scope: 'chrome',
    module: './breadcrumbs/useReplaceBreadcrumbs',
    args: appBreadcrumbsEnabled ? [breadcrumbs, DROP_LAST_CHROME_SEGMENT_OPTIONS] : [[]],
  });

  return (
    <>
      <LwPageHeader hero>
        <PageChromeSlots>
          <PageChromeSlot>
            <PageTitleStack
              title='Lens'
              description='Get an analysis of your stack against the Lightwell Network catalog to immediately surface missing components, alternative options, and compatibility insights.'
              ouiaId='lightwell-coverage-header'
            />
          </PageChromeSlot>
          <PageChromeSlot>
            {showProgress ? (
              <LwCard isGlass={false}>
                <CardBody>
                  <AnalysisProgress
                    step={step}
                    reportUUID={reportUUID}
                    processError={processError}
                    onRetry={onRetry}
                  />
                </CardBody>
              </LwCard>
            ) : (
              <FileUploadCard
                title='Select your manifest file'
                action={<ManifestFormatPopover />}
                isHorizontal
                mainClassName='lw-m-inline-upload'
                file={file}
                fileError={fileError}
                onDropAccepted={onDropAccepted}
                footer={
                  <Flex
                    direction={{ default: 'column' }}
                    alignItems={{ default: 'alignItemsFlexStart' }}
                    gap={{ default: 'gapMd' }}
                    style={{ marginTop: 'var(--pf-t--global--spacer--md)' }}
                  >
                    {trackingAvailable ? (
                      <Flex
                        alignItems={{ default: 'alignItemsCenter' }}
                        gap={{ default: 'gapSm' }}
                        style={{ paddingBlock: 'var(--pf-t--global--spacer--sm)' }}
                      >
                        <Switch
                          id='lens-upload-track-toggle'
                          label='Track improvements for this file'
                          isChecked={trackUpload}
                          onChange={(_event, checked) => setTrackUpload(checked)}
                        />
                        <LwPopover
                          hasHeader='Get notified when coverage improves'
                          hasBody='Lightwell Network adds packages regularly. We can email you when more of the packages in this file have a match.'
                          hasTrigger={
                            <LwButton
                              variant='plain'
                              hasNoPadding
                              aria-label='About tracking improvements'
                              icon={<RhUiQuestionMarkCircleIcon />}
                            />
                          }
                        />
                      </Flex>
                    ) : null}
                    {file && !fileError ? (
                      <LwButton variant='primary' onClick={onAnalyze}>
                        Analyze
                      </LwButton>
                    ) : null}
                    <Content
                      component='small'
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        gap: 'var(--pf-t--global--spacer--xs)',
                      }}
                    >
                      <ExclamationTriangleIcon />
                      All uploaded files are saved for up to 90 days.
                    </Content>
                  </Flex>
                }
              />
            )}
          </PageChromeSlot>
        </PageChromeSlots>
        <PageChromeSlots>
          <PageChromeSlot>
            <Content>
              Supported formats: CSV, CycloneDX, SPDX, POM, requirements.txt
              <br />
              Analysis of a pom.xml is not accurate by itself, because it does not include all
              dependencies.
              <br />
              Upload an SBOM for a more accurate analysis. <GenerateSbomPopover />
              <br />
              File size limit: Up to 10MB for POM files. Up to 15MB for all other supported formats.
            </Content>
          </PageChromeSlot>
        </PageChromeSlots>
      </LwPageHeader>
      {trackingAvailable ? (
        <PageSection aria-label='Your tracked files' hasBodyWrapper={false}>
          <LwCard>
            <CardBody>
              <TrackedFilesTable />
            </CardBody>
          </LwCard>
        </PageSection>
      ) : null}
    </>
  );
};

export default ManifestUpload;
