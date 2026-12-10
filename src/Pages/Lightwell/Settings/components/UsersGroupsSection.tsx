import { Button, Content } from '@patternfly/react-core';
import ExternalLinkAltIcon from '@patternfly/react-icons/dist/esm/icons/external-link-alt-icon';
import { createUseStyles } from 'react-jss';

const HCC_USERS_URL = 'https://console.redhat.com/iam/user-access/users';

const useStyles = createUseStyles({
  root: {
    display: 'flex',
    flexDirection: 'column' as const,
    gap: 'var(--pf-t--global--spacer--lg)',
  },
});

const UsersGroupsSection = () => {
  const classes = useStyles();

  return (
    <div className={classes.root}>
      <Content component='p'>
        Control who can access Lightwell and what they can do. User and group management
        lives in the Red Hat Console.
      </Content>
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
    </div>
  );
};

export default UsersGroupsSection;
