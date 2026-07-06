import { Feather } from "@expo/vector-icons";
import React from "react";
import {
  Modal,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useColors } from "@/hooks/useColors";

interface Notification {
  id: string;
  icon: string;
  iconColor: string;
  iconBg: string;
  title: string;
  body: string;
  time: string;
  isRead: boolean;
}

interface NotificationSheetProps {
  visible: boolean;
  onClose: () => void;
  notifications: Notification[];
  role: "worker" | "contractor" | "owner";
}

export const WORKER_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    icon: "check-circle",
    iconColor: "#16A34A",
    iconBg: "#F0FDF4",
    title: "Application Viewed",
    body: 'Rajesh Builders viewed your application for "Senior Mason"',
    time: "2 min ago",
    isRead: false,
  },
  {
    id: "n2",
    icon: "zap",
    iconColor: "#F97316",
    iconBg: "#FFF7ED",
    title: "Urgent Job Match!",
    body: "A new Mason job in Andheri matches your profile. ₹750/day",
    time: "15 min ago",
    isRead: false,
  },
  {
    id: "n3",
    icon: "star",
    iconColor: "#F59E0B",
    iconBg: "#FFFBEB",
    title: "You're Shortlisted!",
    body: 'Apex Structures shortlisted you for "Steel Fixer – High Rise"',
    time: "1 hr ago",
    isRead: true,
  },
  {
    id: "n4",
    icon: "bell",
    iconColor: "#2563EB",
    iconBg: "#EFF6FF",
    title: "Reminder",
    body: "Your profile is 80% complete. Add your Aadhaar to get more jobs.",
    time: "3 hrs ago",
    isRead: true,
  },
];

export const CONTRACTOR_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    icon: "users",
    iconColor: "#2563EB",
    iconBg: "#EFF6FF",
    title: "8 New Applications",
    body: '8 workers applied to your "Senior Mason" job in Andheri',
    time: "5 min ago",
    isRead: false,
  },
  {
    id: "n2",
    icon: "check-circle",
    iconColor: "#16A34A",
    iconBg: "#F0FDF4",
    title: "Worker Confirmed",
    body: "Raju Kumar confirmed availability for your Andheri project",
    time: "30 min ago",
    isRead: false,
  },
  {
    id: "n3",
    icon: "alert-circle",
    iconColor: "#F59E0B",
    iconBg: "#FFFBEB",
    title: "Job Expiring Soon",
    body: '"Electrician – Residential Project" expires in 2 days',
    time: "2 hrs ago",
    isRead: true,
  },
];

export const OWNER_NOTIFICATIONS: Notification[] = [
  {
    id: "n1",
    icon: "file-text",
    iconColor: "#16A34A",
    iconBg: "#F0FDF4",
    title: "New Quotation Received!",
    body: "Metro Build Corp sent you a quotation for ₹42L",
    time: "10 min ago",
    isRead: false,
  },
  {
    id: "n2",
    icon: "star",
    iconColor: "#F59E0B",
    iconBg: "#FFFBEB",
    title: "Contractor Reviewed",
    body: "Rajesh Builders (★4.7) is now available in your area",
    time: "1 hr ago",
    isRead: false,
  },
  {
    id: "n3",
    icon: "bell",
    iconColor: "#F97316",
    iconBg: "#FFF7ED",
    title: "Project Milestone",
    body: "Your Bandra 3BHK project is 65% complete",
    time: "Yesterday",
    isRead: true,
  },
];

export function NotificationSheet({ visible, onClose, notifications }: NotificationSheetProps) {
  const colors = useColors();
  const unreadCount = notifications.filter((n) => !n.isRead).length;

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <TouchableOpacity style={styles.overlay} activeOpacity={1} onPress={onClose} />
      <SafeAreaView style={[styles.sheet, { backgroundColor: colors.card }]}>
        <View style={[styles.handle, { backgroundColor: colors.border }]} />
        <View style={styles.header}>
          <View>
            <Text style={[styles.title, { color: colors.foreground }]}>Notifications</Text>
            {unreadCount > 0 && (
              <Text style={[styles.subtitle, { color: colors.mutedForeground }]}>
                {unreadCount} unread
              </Text>
            )}
          </View>
          <TouchableOpacity onPress={onClose}>
            <Feather name="x" size={22} color={colors.mutedForeground} />
          </TouchableOpacity>
        </View>
        <ScrollView showsVerticalScrollIndicator={false} style={styles.list}>
          {notifications.map((notif) => (
            <TouchableOpacity
              key={notif.id}
              style={[
                styles.notifRow,
                {
                  backgroundColor: notif.isRead ? "transparent" : colors.primary + "08",
                  borderBottomColor: colors.border,
                },
              ]}
              activeOpacity={0.8}
            >
              <View style={[styles.iconBox, { backgroundColor: notif.iconBg }]}>
                <Feather name={notif.icon as any} size={18} color={notif.iconColor} />
              </View>
              <View style={styles.notifText}>
                <View style={styles.notifTitleRow}>
                  <Text style={[styles.notifTitle, { color: colors.foreground }]}>{notif.title}</Text>
                  {!notif.isRead && (
                    <View style={[styles.unreadDot, { backgroundColor: colors.primary }]} />
                  )}
                </View>
                <Text style={[styles.notifBody, { color: colors.mutedForeground }]} numberOfLines={2}>
                  {notif.body}
                </Text>
                <Text style={[styles.notifTime, { color: colors.mutedForeground }]}>{notif.time}</Text>
              </View>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.4)",
  },
  sheet: {
    maxHeight: "75%",
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: -4 },
    shadowOpacity: 0.12,
    shadowRadius: 12,
    elevation: 16,
  },
  handle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    alignSelf: "center",
    marginTop: 12,
  },
  header: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 16,
    paddingBottom: 12,
  },
  title: {
    fontSize: 18,
    fontFamily: "Inter_700Bold",
  },
  subtitle: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    marginTop: 2,
  },
  list: {
    paddingHorizontal: 20,
  },
  notifRow: {
    flexDirection: "row",
    gap: 12,
    paddingVertical: 14,
    borderBottomWidth: 1,
    paddingHorizontal: 4,
    borderRadius: 8,
  },
  iconBox: {
    width: 42,
    height: 42,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    flexShrink: 0,
  },
  notifText: {
    flex: 1,
    gap: 3,
  },
  notifTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  notifTitle: {
    fontSize: 14,
    fontFamily: "Inter_600SemiBold",
    flex: 1,
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  notifBody: {
    fontSize: 12,
    fontFamily: "Inter_400Regular",
    lineHeight: 17,
  },
  notifTime: {
    fontSize: 11,
    fontFamily: "Inter_400Regular",
  },
});
