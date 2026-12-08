import { Bullseye, Content, Grid, Spinner, Stack, StackItem } from '@patternfly/react-core';
import { createUseStyles } from 'react-jss';

const useStyles = (minHeight?: string | number) =>
  createUseStyles({
    loader: {
      height: '100%',
      minHeight: minHeight,
    },
  });

type LoaderProps = {
  minHeight?: string | number;
  label?: string;
  message?: string;
};

export default function Loader({ minHeight = '40vh', label = 'Loading', message }: LoaderProps) {
  const classes = useStyles(minHeight)();
  return (
    <Grid className={classes.loader}>
      <Bullseye>
        <Stack hasGutter>
          <StackItem>
            <Spinner size='xl' aria-label={label} />
          </StackItem>
          {message ? (
            <StackItem>
              <Content component='p'>{message}</Content>
            </StackItem>
          ) : null}
        </Stack>
      </Bullseye>
    </Grid>
  );
}
