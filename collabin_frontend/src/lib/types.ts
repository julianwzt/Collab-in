export interface User {
  userId: number;
  idPengguna: number;
  namaLengkap: string;
  username: string;
  email: string;
  phoneNumber?: string;
  profilePicture: string | null;
  institusi: string;
  posisiSaatIni: string;
  bio: string;
  keahlian: string[];
  lokasi: string;
  whatsapp: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  github: string;
  website: string;
  timezone: string;
  isVerified: boolean;
  provider: string;
  createdAt?: string;
  token?: string;
  expiredAt?: number;
  verificationPreviewUrl?: string;
  verificationToken?: string;
}

export interface ProjectOwner {
  id: number;
  userId: number;
  fullName: string;
  username?: string;
  email: string;
  posisiSaatIni?: string;
  profilePicture: string | null;
}

export interface Project {
  id: number;
  projectId: number;
  title: string;
  description: string;
  category: string[];
  requiredSkills: string[];
  status: string;
  visibility: "PUBLIC" | "PRIVATE";
  repositoryLink: string;
  projectPicture: string | null;
  fileUrl?: string | null;
  deadline: string | null;
  createdAt: string;
  memberCount: number;
  pendingCount: number;
  owner: ProjectOwner | null;
}

export interface CollaboratorUser {
  collaborationId: number;
  idPengguna: number;
  namaLengkap: string;
  username: string;
  email: string;
  phoneNumber?: string;
  profilePicture: string | null;
  institusi: string;
  posisiSaatIni: string;
  bio: string;
  keahlian: string;
  lokasi: string;
  whatsapp: string;
  instagram: string;
  facebook: string;
  linkedin: string;
  github: string;
  website: string;
  role: string;
  status: string;
  requestStatus: string;
  averageRating: number;
  requestedAt: string;
}

export interface CollaborationItem {
  collaborationId: number;
  projectId: number;
  idPengguna: number;
  role: string;
  status: string;
  joinDate: string;
  project: Project;
  owner: ProjectOwner | null;
}

export interface RecommendationItem {
  recommendationId: number;
  recUser: number;
  recUserName: string;
  recUserPicture: string | null;
  toUser: number;
  toUserName: string;
  toUserPicture: string | null;
  projectId: number;
  projectTitle: string;
  message: string;
  status: "PENDING" | "ACCEPTED" | "REJECTED";
  timestamp: string;
}

export interface NotificationItem {
  notificationId: number;
  recipientUserId: number;
  actorUserId: number | null;
  projectId: number | null;
  collaborationId: number | null;
  type: string;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
  readAt: string | null;
  project?: {
    projectId: number;
    title: string;
    description: string;
    projectPicture: string | null;
    status: string;
  } | null;
}

export interface ActivityLogItem {
  activityLogId: number;
  userId?: number;
  namaLengkap: string;
  profilePicture?: string | null;
  projectId: number | null;
  projectTitle?: string | null;
  action: string;
  message: string;
  isRead?: boolean;
  timestamp: string;
}

export interface RecapData {
  dailyContributions: Record<string, number>;
  totalContributions: number;
  ownedProjectsCount: number;
  collaborationProjectsCount: number;
  contributionActsCount: number;
  activeProjectsCount: number;
  recentActivities: ActivityLogItem[];
}

export interface CalendarTaskEvent {
  eventId: number;
  projectId: number | null;
  projectTitle: string;
  projectPicture: string | null;
  title: string;
  description: string;
  sprint: string;
  deadline: string | null;
  reminderSettings: string | null;
  assignedTo: number | null;
  progress: number;
  notes: string;
  attachmentUrl: string | null;
  isDone: boolean;
  isProjectDeadline: boolean;
  updatedAt: string | null;
}

export interface RatingItem {
  ratingId: number;
  projectId: number;
  projectTitle: string;
  ratedUserId: number;
  ratedUserName: string;
  ratedUserProfilePicture: string | null;
  ownerUserId: number;
  ownerName: string;
  ownerProfilePicture: string | null;
  ratingValue: number;
  review: string;
  createdAt: string;
  updatedAt: string | null;
}

export interface UserRatingSummary {
  userId: number;
  namaLengkap: string;
  profilePicture: string | null;
  averageRating: number;
  totalRatings: number;
  ratings: RatingItem[];
}

export interface PortfolioItem {
  portfolioId: number;
  idPengguna: number;
  title: string;
  description: string;
  fileUrl: string;
  image: string | null;
  uploadDate: string;
}

export interface ConversationItem {
  projectId: number;
  title: string;
  projectPicture: string | null;
  isOwner: boolean;
  memberCount: number;
  lastMessage: ChatMessageItem | null;
  unreadCount: number;
}

export interface ChatMessageItem {
  id: number;
  projectId: number;
  senderId: number;
  senderName: string;
  senderPicture: string | null;
  text: string;
  createdAt: string;
}

export interface OtpChallengeResponse {
  requiresOtp: boolean;
  channel: "email" | "sms";
  purpose: "register" | "login";
  identifier: string;
  targetMasked: string;
  expiresInMinutes: number;
  deliveredVia: "smtp" | "sms" | "preview";
  otpPreview?: string;
}
