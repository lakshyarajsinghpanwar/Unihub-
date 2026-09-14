/**
 * useNotifications – shared hook that accesses the single authoritative
 * NotificationContext across UniHub.
 *
 * Both the top-right Navbar bell badge and every dashboard's NotificationPanel
 * consume this exact same state, ensuring immediate, zero-lag synchronization
 * across all mutations (mark as read, mark as unread, mark all read, delete,
 * delete all, and new socket notifications).
 */
import { useNotificationsContext } from '../context/NotificationContext';

const useNotifications = () => {
    return useNotificationsContext();
};

export default useNotifications;
