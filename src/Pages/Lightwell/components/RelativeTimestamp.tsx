import { Timestamp } from '@patternfly/react-core';
import dayjs from 'dayjs';
import relativeTime from 'dayjs/plugin/relativeTime';

dayjs.extend(relativeTime);

type RelativeTimestampProps = {
  date: string;
};

const RelativeTimestamp = ({ date }: RelativeTimestampProps) => (
  <Timestamp
    date={new Date(date)}
    dateFormat='medium'
    timeFormat='short'
    tooltip={{ variant: 'default' }}
    style={{ fontSize: 'inherit', textDecoration: 'none' }}
  >
    {dayjs(date).fromNow()}
  </Timestamp>
);

export default RelativeTimestamp;
