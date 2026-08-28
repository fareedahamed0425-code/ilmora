import { supabase } from "./supabaseClient";
import { UserProfile, Exam, DailyEvent } from "../types";

// Table References
const USERS_TABLE = "users";
const EXAMS_TABLE = "exams";
const DAILY_SCHEDULES_TABLE = "daily_schedules";
const MOOD_LOGS_TABLE = "mood_logs";
const PROFILE_IMAGES_BUCKET = "profile_images";

/**
 * Saves or updates a user profile across multiple tables in Supabase
 */
export const saveUserProfile = async (profile: UserProfile): Promise<void> => {
  try {
    // Separate array fields from base profile
    const { exams, dailySchedule, moodLogs, ...baseProfile } = profile;

    // 1. Upsert base profile
    const { error: userError } = await supabase
      .from(USERS_TABLE)
      .upsert(baseProfile, { onConflict: 'id' });

    if (userError) throw userError;

    // 2. Sync exams (Delete all existing, then insert new)
    await supabase.from(EXAMS_TABLE).delete().eq('user_id', profile.id);
    if (exams && exams.length > 0) {
      const examsToInsert = exams.map((e) => ({ ...e, user_id: profile.id }));
      const { error: examsError } = await supabase.from(EXAMS_TABLE).insert(examsToInsert);
      if (examsError) throw examsError;
    }

    // 3. Sync daily schedules
    await supabase.from(DAILY_SCHEDULES_TABLE).delete().eq('user_id', profile.id);
    if (dailySchedule && dailySchedule.length > 0) {
      const scheduleToInsert = dailySchedule.map((s) => ({ ...s, user_id: profile.id }));
      const { error: scheduleError } = await supabase.from(DAILY_SCHEDULES_TABLE).insert(scheduleToInsert);
      if (scheduleError) throw scheduleError;
    }

    // 4. Upsert mood logs
    await supabase.from(MOOD_LOGS_TABLE).delete().eq('user_id', profile.id);
    if (moodLogs && moodLogs.length > 0) {
      const mlData = moodLogs.map(ml => ({ ...ml, user_id: profile.id }));
      const { error: mlError } = await supabase.from(MOOD_LOGS_TABLE).insert(mlData);
      if (mlError) throw mlError;
    }

    console.log("Profile and relations saved to Supabase");
  } catch (error) {
    console.error("Error saving profile:", error);
    throw error;
  }
};

/**
 * Fetches a user profile from Supabase
 */
export const getUserProfile = async (uid: string): Promise<UserProfile | null> => {
  try {
    // 1. Fetch base profile
    const { data: user, error: userError } = await supabase
      .from(USERS_TABLE)
      .select('*')
      .eq('id', uid)
      .single();

    if (userError) {
      if (userError.code === 'PGRST116') {
        // No rows returned
        return null;
      }
      throw userError;
    }

    // 2. Fetch exams
    const { data: exams, error: examsError } = await supabase
      .from(EXAMS_TABLE)
      .select('id, subject, date')
      .eq('user_id', uid);
    
    if (examsError) throw examsError;

    // 3. Fetch Daily Schedules
    const { data: scheduleData, error: scheduleError } = await supabase
      .from(DAILY_SCHEDULES_TABLE)
      .select('id, day, time, title, type, completed')
      .eq('user_id', uid);
    
    if (scheduleError) throw scheduleError;

    // 4. Fetch Mood Logs
    const { data: moodData, error: moodError } = await supabase
      .from(MOOD_LOGS_TABLE)
      .select('date, mood')
      .eq('user_id', uid);

    if (moodError) throw moodError;

    // Construct final UserProfile
    const profile: UserProfile = {
      ...(user as any),
      exams: (exams as Exam[]) || [],
      dailySchedule: (scheduleData as DailyEvent[]) || [],
      moodLogs: (moodData as { date: string; mood: string }[]) || [],
    };

    return profile;
  } catch (error) {
    console.error("Error fetching profile:", error);
    throw error;
  }
};

/**
 * Uploads a profile image to Supabase Storage and returns the public URL
 */
export const uploadProfileImage = async (uid: string, file: File): Promise<string> => {
  try {
    const filePath = `${uid}_${Date.now()}`;
    const { error: uploadError } = await supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .upload(filePath, file, {
        cacheControl: '3600',
        upsert: false
      });

    if (uploadError) throw uploadError;

    const { data } = supabase.storage
      .from(PROFILE_IMAGES_BUCKET)
      .getPublicUrl(filePath);

    return data.publicUrl;
  } catch (error) {
    console.error("Error uploading image:", error);
    throw error;
  }
};
