import { createContext, useContext, useState, type PropsWithChildren } from 'react';

export type SettingsSection = 'appearance' | 'alert-manager' | 'service-accounts' | 'users-groups';

type SettingsDrawerContextValue = {
  isOpen: boolean;
  activeSection: SettingsSection;
  openDrawer: (section?: SettingsSection) => void;
  closeDrawer: () => void;
  setActiveSection: (section: SettingsSection) => void;
};

const SettingsDrawerContext = createContext<SettingsDrawerContextValue>({
  isOpen: false,
  activeSection: 'appearance',
  openDrawer: () => undefined,
  closeDrawer: () => undefined,
  setActiveSection: () => undefined,
});

export const useSettingsDrawer = () => useContext(SettingsDrawerContext);

export const SettingsDrawerProvider = ({ children }: PropsWithChildren) => {
  const [isOpen, setIsOpen] = useState(false);
  const [activeSection, setActiveSection] = useState<SettingsSection>('appearance');

  const openDrawer = (section: SettingsSection = 'appearance') => {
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
