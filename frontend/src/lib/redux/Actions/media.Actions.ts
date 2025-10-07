import { askAI } from "@/lib/services/api";
import { createAsyncThunk } from "@reduxjs/toolkit";
import { addChatfromUser } from "../slices/mediaSlice";

export const chatWithAI = createAsyncThunk(
  'media/askAI',
  async (data: string, { rejectWithValue,dispatch }) => {
    try {
      dispatch(addChatfromUser({
        id: Date.now(),
        text: data,     
        sender: 'user',
        timestamp: new Date(),
      }));
      const response = await askAI(data);
     console.log('AI Response:', response);

      return response
    } catch (error) {
      if (error instanceof Error) {
        return rejectWithValue(error.message);
      }
      return rejectWithValue('Unknown error occurred');
    }
  }
);