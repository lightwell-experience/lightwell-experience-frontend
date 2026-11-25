import { Button, Content, Divider } from '@patternfly/react-core';
import ExternalLinkAltIcon from '@patternfly/react-icons/dist/esm/icons/external-link-alt-icon';
import KeyIcon from '@patternfly/react-icons/dist/esm/icons/key-icon';
import UsersIcon from '@patternfly/react-icons/dist/esm/icons/users-icon';
import { createUseStyles } from 'react-jss';

const HCC_USERS_URL = 'https://console.redhat.com/iam/user-access/users';
const HCC_ROLES_URL = 'https://console.redhat.com/iam/user-access/roles';
const HCC_SERVICE_ACCOUNTS_URL = 'https://console.redhat.com/iam/service-accounts';

const useStyles = createUseStyles({
  root: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--lg)',
  },
  group: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--sm)',
  },
  groupLabel: {
    color: 'var(--pf-t--global--text--color--subtle)',
    fontSize: 'var(--pf-t--global--font--size--sm)',
    fontWeight: 'var(--pf-t--global--font--weight--body--bold)',
    textTransform: 'uppercase' as const,
    letterSpacing: '0.05em',
  },
  links: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--xs)',
    alignItems: 'flex-start',
  },
});

const AccessManagementSection = () => {
  const classes = useStyles();

  return (
    <div className={classes.root}>
      <Content component='p'>
        Control who can access Lightwell and what they can do. Full management lives in the Red Hat
        Console — links below open in a new tab.
      </Content>

      <div className={classes.group}>
        <span className={classes.groupLabel}>
          <UsersIcon aria-hidden /> &nbsp;Users &amp; Groups
        </span>
        <div className={classes.links}>
          <Button
            component='a'
            href={HCC_USERS_URL}
            target='_blank'
            rel='noopener noreferrer'
            variant='link'
            isInline
            icon={<ExternalLinkAltIcon />}
            iconPosition='end'
          >
            Manage users and groups
          </Button>
          <Button
            component='a'
            href={HCC_ROLES_URL}
            target='_blank'
            rel='noopener noreferrer'
            variant='link'
            isInline
            icon={<ExternalLinkAltIcon />}
            iconPosition='end'
          >
            Manage roles
          </Button>
        </div>
      </div>

      <Divider />

      <div className={classes.group}>
        <span className={classes.groupLabel}>
          <KeyIcon aria-hidden /> &nbsp;Service Accounts &amp; Tokens
        </span>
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
    </div>
  );
};

export default AccessManagementSection;
