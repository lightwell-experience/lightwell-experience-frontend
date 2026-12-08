import { Outlet } from 'react-router-dom';

import { useAppContext } from 'middleware/AppContext';
import StartupSkeleton from './StartupSkeleton';

const StartupGate = () => {
  const { isFetchingPermissions } = useAppContext();

  return isFetchingPermissions ? <StartupSkeleton /> : <Outlet />;
};

export default StartupGate;
