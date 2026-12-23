import { createContext, useContext } from 'react';
import { Outlet } from 'react-router-dom';

import { LwAlert } from 'kit/components/primitives';

const LightwellDemoContext = createContext(false);

export const useLightwellDemo = () => useContext(LightwellDemoContext);

export const LightwellDemoLayout = () => (
  <LightwellDemoContext.Provider value={true}>
    <LwAlert
      variant='info'
      className='lightwell-demo-banner'
      title='This is a demo site. The data shown here is for demonstration purposes only.'
    />
    <Outlet />
  </LightwellDemoContext.Provider>
);
