import { Button, Content } from '@patternfly/react-core';
import ExternalLinkAltIcon from '@patternfly/react-icons/dist/esm/icons/external-link-alt-icon';
import { createUseStyles } from 'react-jss';

const HCC_SERVICE_ACCOUNTS_URL = 'https://console.redhat.com/iam/service-accounts';

const useStyles = createUseStyles({
  root: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--lg)',
  },
});

const ServiceAccountsSection = () => {
  const classes = useStyles();

  return (
    <div className={classes.root}>
      <Content component='p'>
        Use service accounts to securely connect automated pipelines, CI/CD systems, and
        third-party tools to Lightwell without exposing user credentials.
      </Content>
      <Button
        component='a'
        href={HCC_SERVICE_ACCOUNTS_URL}
        target='_blank'
        rel='noopener noreferrer'
        variant='link'
        isInline
        icon={<ExternalLinkAltIcon />}
        iconPosition='end'
      >
        Manage service accounts
      </Button>
    </div>
  );
};

export default ServiceAccountsSection;
