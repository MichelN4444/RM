export type EmotionalMood =
  | 'radiant'
  | 'loved'
  | 'peaceful'
  | 'nostalgic'
  | 'tired'
  | 'need_hugs';

export type DateMood =
  | 'radiant'
  | 'romantic'
  | 'peaceful'
  | 'adventure'
  | 'cozy'
  | 'difficult_overcome';

export type MemoryEntryType = 'memory' | 'milestone' | 'resilience';

export type SpecialDateCategory =
  | 'aniversario'
  | 'viaje'
  | 'cumpleaños'
  | 'cita'
  | 'hito';

export type PromptCategory =
  | 'gratitud'
  | 'intimidad'
  | 'futuro'
  | 'comunicacion'
  | 'recuerdos'
  | 'crecimiento';

export type AppThemePalette = 'rose' | 'blue' | 'green';

export interface CustomMoodState {
  emoji: string;
  label: string;
}

export interface SavedCustomMood {
  id: string;
  emoji: string;
  label: string;
}

export interface SavedPlaceLabel {
  id: string;
  label: string;
  latitude: number;
  longitude: number;
  emoji?: string;
}

export interface ProfilePreferences {
  app_theme?: AppThemePalette;
  custom_mood?: CustomMoodState | null;
  saved_custom_moods?: SavedCustomMood[];
  saved_places?: SavedPlaceLabel[];
  zodiac_sign: string;
  love_languages: string[];
  likes: string[];
  dislikes: string[];
  favorites: {
    foods: string[];
    flowers: string[];
    colors: string[];
    coffee_or_tea: string;
    music_artists: string[];
    perfume: string;
  };
  sizes: {
    shirt: string;
    pants: string;
    shoes: string;
    ring: string;
  };
  wishlist_places: string[];
  gift_wishlist: string[];
}

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  birthdate: string | null;
  avatar_url: string | null;
  current_mood: EmotionalMood;
  mood_note: string | null;
  mood_updated_at: string;
  preferences: ProfilePreferences;
  created_at: string;
}

export interface Relationship {
  id: string;
  title: string;
  code_invite: string;
  meeting_date: string;
  anniversary_date: string | null;
  marriage_date: string | null;
  status: 'pending' | 'active' | 'archived';
  theme_palette: 'warm-rose' | 'soft-wine' | 'sand-minimal' | 'midnight-intimate';
  created_at: string;
}

export interface RelationshipMember {
  id: string;
  relationship_id: string;
  user_id: string;
  role: 'creator' | 'partner';
  joined_at: string;
  profile?: Profile;
}

export interface DateMet {
  id: string;
  relationship_id: string;
  date: string; // YYYY-MM-DD
  note: string | null;
  location: string | null;
  mood: DateMood;
  photo_url: string | null;
  created_by: string | null;
  created_at: string;
}

export interface Memory {
  id: string;
  relationship_id: string;
  title: string;
  description: string | null;
  memory_date: string; // YYYY-MM-DD
  media_urls: string[];
  tags: string[];
  location: string | null;
  latitude?: number | null;
  longitude?: number | null;
  entry_type: MemoryEntryType;
  is_favorite: boolean;
  created_by: string | null;
  created_at: string;
}

export interface WeeklyPrompt {
  id: string;
  prompt_text: string;
  category: PromptCategory;
  week_order: number;
  is_active: boolean;
}

export interface WeeklyCheckin {
  id: string;
  relationship_id: string;
  prompt_id: string;
  user_id: string;
  week_number: number;
  year: number;
  answer_text: string;
  mood_rating: number; // 1-5
  answered_at: string;
}

export interface SpecialDate {
  id: string;
  relationship_id: string;
  title: string;
  date: string; // YYYY-MM-DD
  category: SpecialDateCategory;
  is_recurring: boolean;
  notify_days_before: number;
  notes?: string | null;
}

export interface FlashbackItem {
  source_type: 'memory' | 'date_met';
  item_id: string;
  title: string;
  description: string | null;
  event_date: string;
  years_ago: number;
  media_url: string | null;
  location: string | null;
  mood: string;
}

export type AdventAttachmentType =
  | 'photo'
  | 'video'
  | 'audio'
  | 'music'
  | 'letter'
  | 'doc'
  | 'gift';

export type MusicProvider = 'spotify' | 'apple_music' | 'other';

export interface AdventAttachment {
  id: string;
  day_id: string;
  calendar_id: string;
  relationship_id: string;
  type: AdventAttachmentType;
  title: string | null;
  content_text: string | null;
  media_url: string | null;
  external_url: string | null;
  music_provider: MusicProvider | null;
  file_name: string | null;
  file_size_bytes: number | null;
  mime_type: string | null;
  duration_seconds: number | null;
  sort_order: number;
  created_at: string;
}

export interface AdventDay {
  id: string;
  calendar_id: string;
  relationship_id: string;
  day_number: number;
  unlock_date: string; // YYYY-MM-DD
  title: string | null;
  message: string | null;
  is_ready: boolean;
  opened_at: string | null;
  attachments: AdventAttachment[];
}

export type AdventColorPalette =
  | 'auto'
  | 'green'
  | 'red'
  | 'wine'
  | 'blue'
  | 'yellow';

export type AdventDoorStyle =
  | 'mixed'
  | 'gifts'
  | 'envelopes'
  | 'boxes'
  | 'doors';

export interface EntryComment {
  id: string;
  relationship_id: string;
  target_type: 'memory' | 'date_met';
  target_id: string;
  user_id: string;
  author_name: string;
  feeling_badge: string | null;
  comment_text: string;
  created_at: string;
}

export interface WeeklyTopicVote {
  id: string;
  relationship_id: string;
  user_id: string;
  week_number: number;
  year: number;
  category: PromptCategory;
  voted_at: string;
}

export interface DailySong {
  id: string;
  relationship_id: string;
  song_date: string; // YYYY-MM-DD
  created_by: string;
  author_name: string;
  source_url: string;
  provider: MusicProvider;
  song_title: string;
  artist_name: string | null;
  cover_url: string | null;
  preview_audio_url: string | null;
  apple_music_url: string | null;
  spotify_url: string | null;
  dedication_note: string | null;
  is_locked_future_for_viewer?: boolean;
  created_at: string;
}

export interface AdventCalendar {
  id: string;
  relationship_id: string;
  created_by: string;
  recipient_id: string | null;
  title: string;
  subtitle: string | null;
  start_date: string; // YYYY-MM-DD
  total_days: number;
  strict_date_lock: boolean;
  is_active: boolean;
  color_palette?: AdventColorPalette;
  door_style?: AdventDoorStyle;
  days: AdventDay[];
}

export interface CoupleSpaceContext {
  isConfigured: boolean;
  relationship: Relationship;
  currentUser: Profile;
  partnerUser: Profile | null;
  datesMet: DateMet[];
  memories: Memory[];
  entryComments: EntryComment[];
  dailySongs: DailySong[];
  specialDates: SpecialDate[];
  currentPrompt: WeeklyPrompt;
  totalPromptsCount: number;
  nextWeekVotes: WeeklyTopicVote[];
  currentWeekWinningCategory: PromptCategory | null;
  myCheckin: WeeklyCheckin | null;
  partnerCheckin: WeeklyCheckin | null;
  partnerHasAnswered: boolean;
  pastCheckins: {
    week_number: number;
    year: number;
    prompt: WeeklyPrompt;
    myAnswer: WeeklyCheckin;
    partnerAnswer: WeeklyCheckin;
  }[];
  flashbacks: FlashbackItem[];
  myAdventCalendar: AdventCalendar;
  partnerAdventCalendar: AdventCalendar;
}
