import { createContext, useContext, useState, type PropsWithChildren } from 'react';

export type SettingsSection = 'access' | 'notifications';

type SettingsDrawerContextValue = {
  isOpen: boolean;
  activeSection: SettingsSection;
  openDrawer: (section?: SettingsSection) => void;
  closeDrawer: () => void;
  setActiveSection: (section: SettingsSection) => void;
};

const SettingsDrawerContext = createContext<SettingsDrawerContextValue>({
  isOpen: false,
  activeSection: 'access',
  openDrawer: () => undefined,
  closeDrawer: () => undefined,
  setActiveSection: () => undefined,
});

export const useSettingsDrawer = () => useContext(SettingsDrawerContext);

export const SettingsDrawerProvider = ({ children }: PropsWithChildren) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSection>('access');

  const openDrawer = (section: SettingsSection = 'access') => {
    setActiveSection(section);
    setIsOpen(true);
  };

  const closeDrawer = () => setIsOpen(false);

  return (
    <SettingsDrawerContext.Provider
      value={{ isOpen, activeSection, openDrawer, closeDrawer, setActiveSection }}
    >
      {children}
    </SettingsDrawerContext.Provider>
  );
};
