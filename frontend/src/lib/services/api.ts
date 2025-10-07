import { InstrumentAnalysis } from "../redux/slices/mediaSlice";

// API base URL
// const API_BASE_URL = 'https://backend.mediavault.datacurve.io';
const API_BASE_URL = 'http://127.0.0.1:8000'; // Use your local or production API base URL


export interface Song {
  access:{
    language: string | null;

  };
  administrative:{
    file_name: string;
    date_uploaded: string;
  };
  // Descriptive: {
  //   title: string;
  //   description?: string;
  //   tags: string[];
  //   genre: string;
  // };
  descriptive: {
    duration: string;
    author: string;
    performers: boolean;
    file_name: string;
    title: string;
    description?: string;
    tags: string[];
    genre: string;
    lyrics: string;
  };
  // access_discovery: {
  //   language: string;
  // };
  // lyrics: string;
}

export interface ApiFile {
  _id: Record<string, unknown>;
  fileName: string;
  fileFormat: string;
  fileSource: string | null;
  fileSize: number;
  transcription: string;
  file_url: string;
  created_at: string;
  updated_at: string;
  parameters: {
    songs: Song[];
  
  };
  duration: number;
  instrument_analysis:InstrumentAnalysis
  id: string;
  AISummary:string;
}
export interface ApiResponse {
  documents: ApiFile[];
  status: string;
  message?: string;
answer: string;
}
export interface DeleteResponse {
  status: string;
  message?: string;
}
export interface UploadResponse {
  document: ApiFile;
  status: string;
  message?: string;
}

export interface TranscriptionResponse {
  status: string;
  message?: string;
}

export interface FetchParamsResponse {
  document: ApiFile;
  status: string;
  message?: string;
}

// Function to fetch all files (using POST method as requested with updated endpoint)
export const fetchFiles = async (): Promise<ApiResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/allfiles`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      // Empty body for POST request
      body: JSON.stringify({})
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data: ApiResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching files:', error);
    throw error;
  }
};

// Function to fetch a single file by ID
export const fetchFileById = async (fileId: string): Promise<ApiFile> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/${fileId}`, {
      method: 'GET',
      headers: {
        'Accept': 'application/json',
      },
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data = await response.json();
    return data;
  } catch (error) {
    console.error(`Error fetching file with ID ${fileId}:`, error);
    throw error;
  }
};

// Function to request transcription for a file using the new endpoint
export const transcribeFile = async (fileId: string): Promise<TranscriptionResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/transcribe`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file_id: fileId }),
    });

    // if (!response.ok) {
    //   throw new Error(`API Error: ${response.status}`);
    // }

    const data: TranscriptionResponse = await response.json();
    fetchFiles(); // Refresh the file list after transcription request
    return data;
  } catch (error) {
    console.error('Error requesting transcription:', error);
    throw error;
  }
};

// Function to fetch file parameters (details)
export const fetchFileParams = async (fileId: string): Promise<FetchParamsResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/fetchparams`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ file_id: fileId }),
    });

    // if (!response.ok) {
    //   throw new Error(`API Error: ${response.status}`);
    // }

    const data: FetchParamsResponse = await response.json();
    fetchFiles(); // Refresh the file list after transcription request

    return data;
  } catch (error) {
    console.error(`Error fetching file parameters for ID ${fileId}:`, error);
    throw error;
  }
};

// Function to upload a file
export const uploadFile = async (
  file: File,
  onProgress?: (progress: number) => void
): Promise<UploadResponse> => {
  return new Promise((resolve, reject) => {
    try {
      // Create FormData
      const formData = new FormData();
      formData.append('file', file);

      // Use XMLHttpRequest for progress tracking
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `${API_BASE_URL}/file/upload`, true);

      // Track upload progress
      if (onProgress) {
        xhr.upload.onprogress = (event) => {
          if (event.lengthComputable) {
            const progressPercentage = Math.round((event.loaded / event.total) * 100);
            onProgress(progressPercentage);
          }
        };
      }

      // Handle response
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try {
            const response = JSON.parse(xhr.responseText);
            resolve(response);
          } catch (error) {
            reject(new Error('Invalid JSON response from server'));
          }
        } else {
          reject(new Error(`Upload failed with status ${xhr.status}: ${xhr.statusText}`));
        }
      };

      // Handle network errors
      xhr.onerror = () => {
        reject(new Error('Network error occurred during file upload'));
      };

      // Start the upload
      xhr.send(formData);
    } catch (error) {
      reject(error);
    }
  });
};
export const deleteMediaFile = async (fileId: string): Promise<DeleteResponse> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/soft_delete/${fileId}`, {
      method: 'DELETE',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      // Empty body for POST request
      body: JSON.stringify({})
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data: DeleteResponse = await response.json();
    fetchFiles();
    return data;
  } catch (error) {
    console.error('Error fetching files:', error);
    throw error;
  }
};
export const askAI= async (input: string): Promise<{
  answer: string;
  status: string;
  message?: string;
  documents?: ApiFile[];
  error?: string;
 
}> => {
  try {
    const response = await fetch(`${API_BASE_URL}/file/chat`, {
      method: 'POST',
      headers: {
        'Accept': 'application/json',
        'Content-Type': 'application/json'
      },
      // Empty body for POST request
      body: JSON.stringify({
        question: input
      })
    });

    if (!response.ok) {
      throw new Error(`API Error: ${response.status}`);
    }

    const data: ApiResponse = await response.json();
    return data;
  } catch (error) {
    console.error('Error fetching files:', error);
    throw error;
  }
};