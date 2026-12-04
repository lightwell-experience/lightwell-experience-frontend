import { useState } from 'react';
import { Features, getFeatures } from './FeatureApi';
import useErrorNotification from 'Hooks/useErrorNotification';
import axios from 'axios';

export const useFetchFeaturesQuery = () => {
  const [isLoading, setIsLoading] = useState(false);
  const errorNotifier = useErrorNotification();

  const fetchFeatures = async (): Promise<Features | null> => {
    setIsLoading(true);
    let features: Features | null = null;
    try {
      features = await getFeatures();
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && err.response?.status == 401) {
        setIsLoading(false);
        return null;
      }
      errorNotifier('Error fetching features', 'An error occurred', err, 'fetch-features-error');
    }
    setIsLoading(false);
    return features;
  };

  return { fetchFeatures, isLoading };
};
