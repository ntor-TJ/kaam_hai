/**
 * In-app notification helpers for Kaam Hai.
 * We use Alert.alert for immediate feedback (works cross-platform including web).
 * A NotificationSheet in each home screen serves as the notification center.
 */
import { Alert } from "react-native";

export const notify = {
  jobApplied: (jobTitle: string) =>
    Alert.alert(
      "Application Submitted ✅",
      `Your application for "${jobTitle}" was sent. The contractor will review it soon.`,
      [{ text: "OK" }]
    ),

  workerHired: (workerName: string) =>
    Alert.alert(
      "Worker Contacted 📲",
      `${workerName} has been notified of your interest and will reach out to you.`,
      [{ text: "OK" }]
    ),

  jobPosted: (jobTitle: string) =>
    Alert.alert(
      "Job Posted Live 🚀",
      `"${jobTitle}" is now live. Workers in your area can see and apply.`,
      [{ text: "OK" }]
    ),

  quoteSent: (contractorName: string) =>
    Alert.alert(
      "Quote Request Sent 📄",
      `${contractorName} will respond within 24 hours with a detailed quote.`,
      [{ text: "OK" }]
    ),

  quoteAccepted: (contractorName: string) =>
    Alert.alert(
      "Contractor Hired! 🎉",
      `${contractorName} has been selected for your project. They will contact you shortly.`,
      [{ text: "OK" }]
    ),
};
