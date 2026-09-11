import { createContext, useContext, useState, useCallback } from 'react';

const NavigationContext = createContext(null);

export const NavigationProvider = ({ children }) => {
    const [activeNavigation, setActiveNavigation] = useState(null);

    const setNavigationRoute = useCallback((navData) => {
        if (!navData) {
            setActiveNavigation(null);
            return;
        }
        setActiveNavigation({
            ...navData,
            timestamp: Date.now()
        });
    }, []);

    const clearNavigationRoute = useCallback(() => {
        setActiveNavigation(null);
    }, []);

    return (
        <NavigationContext.Provider
            value={{
                activeNavigation,
                setNavigationRoute,
                clearNavigationRoute
            }}
        >
            {children}
        </NavigationContext.Provider>
    );
};

export const useNavigation = () => {
    const context = useContext(NavigationContext);
    if (!context) {
        throw new Error('useNavigation must be used within a NavigationProvider');
    }
    return context;
};

export default NavigationContext;
