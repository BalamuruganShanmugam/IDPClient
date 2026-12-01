import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  createEnvironmentVariable,
  deleteEnvironmentVariable,
  fetchEnvironmentVariables,
  updateEnvironmentVariable,
  type CreateEnvironmentVariableRequest,
  type UpdateEnvironmentVariableRequest,
} from './environmentVariablesApi';

export const environmentVariableKeys = {
  all: ['environment-variables'] as const,
  list: ['environment-variables', 'list'] as const,
};

export function useEnvironmentVariables() {
  return useQuery({
    queryKey: environmentVariableKeys.list,
    queryFn: fetchEnvironmentVariables,
  });
}

export function useCreateEnvironmentVariable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (request: CreateEnvironmentVariableRequest) => createEnvironmentVariable(request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: environmentVariableKeys.all });
    },
  });
}

export function useUpdateEnvironmentVariable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, request }: { id: string; request: UpdateEnvironmentVariableRequest }) =>
      updateEnvironmentVariable(id, request),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: environmentVariableKeys.all });
    },
  });
}

export function useDeleteEnvironmentVariable() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => deleteEnvironmentVariable(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: environmentVariableKeys.all });
    },
  });
}
