import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';

import {
  addSubmissionFiles,
  createSubmission,
  deleteSubmission,
  deleteSubmissionFile,
  getSubmission,
  listSubmissionPackages,
  listSubmissions,
  type ClearinghouseSubmissionPackageFilters,
  submitSubmission,
  processSubmission,
} from './ClearinghouseApi';

export const CLEARINGHOUSE_SUBMISSIONS_KEY = 'CLEARINGHOUSE_SUBMISSIONS_KEY';
export const CLEARINGHOUSE_SUBMISSION_KEY = 'CLEARINGHOUSE_SUBMISSION_KEY';
export const CLEARINGHOUSE_SUBMISSION_PACKAGES_KEY = 'CLEARINGHOUSE_SUBMISSION_PACKAGES_KEY';

// No `meta` error toast: SubmissionsTable rethrows to the error boundary,
// so adding the global meta toast would double-report the same failure.
export const useSubmissionsListQuery = (page: number, perPage: number) =>
  useQuery({
    queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY, page, perPage],
    queryFn: () => listSubmissions(perPage, (page - 1) * perPage),
    placeholderData: keepPreviousData,
    staleTime: 20000,
  });

// No `meta` error toast: the submission detail views render an inline error
// alert, so the global meta toast would double-report the same failure.
export const useSubmissionQuery = (uuid: string) =>
  useQuery({
    queryKey: [CLEARINGHOUSE_SUBMISSION_KEY, uuid],
    queryFn: () => getSubmission(uuid),
    enabled: !!uuid,
  });

// No `meta` error toast: SubmissionPackagesTable renders an inline error state.
// The package list is fixed once the submission is created, so it never goes stale.
export const useSubmissionPackagesQuery = (
  uuid: string,
  page: number,
  perPage: number,
  filters: ClearinghouseSubmissionPackageFilters,
) =>
  useQuery({
    queryKey: [CLEARINGHOUSE_SUBMISSION_PACKAGES_KEY, uuid, page, perPage, filters],
    queryFn: () => listSubmissionPackages(uuid, perPage, (page - 1) * perPage, filters),
    placeholderData: keepPreviousData,
    staleTime: Infinity,
    enabled: !!uuid,
  });

// Errors are handled inline by the calling hook (useSubmissions) so it can
// surface a toast and keep the intake form open for a retry. The list is
// invalidated on success so the new draft submission shows up in the table
// right away, while the success step is still open in the hero.
export const useCreateSubmissionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (file: File) => createSubmission(file),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};

export const useAddSubmissionFilesMutation = (uuid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (files: File[]) => addSubmissionFiles(uuid, files),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSION_KEY, uuid] });
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};

export const useDeleteSubmissionFileMutation = (uuid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (filename: string) => deleteSubmissionFile(uuid, filename),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSION_KEY, uuid] });
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};

export const useDeleteSubmissionMutation = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (uuid: string) => deleteSubmission(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};

export const useSubmitSubmissionMutation = (uuid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => submitSubmission(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSION_KEY, uuid] });
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};

export const useProcessSubmissionMutation = (uuid: string) => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => processSubmission(uuid),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSION_KEY, uuid] });
      queryClient.invalidateQueries({ queryKey: [CLEARINGHOUSE_SUBMISSIONS_KEY] });
    },
  });
};
