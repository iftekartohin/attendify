import { useEffect, useState } from 'react';
import api, { getErrorMessage } from './api';
import { useAuth } from '../context/AuthContext';

// Course list for pickers: teacher = own courses, student = enrolled courses.
export default function useCourses() {
  const { user } = useAuth();
  const [courses, setCourses] = useState([]);
  const [courseId, setCourseId] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const load = user?.role === 'teacher'
      ? api.get('/courses').then(({ data }) => data.courses)
      : api.get('/enrollments/my').then(({ data }) => data.enrollments.map((e) => e.courseId).filter(Boolean));
    load.then((list) => {
      setCourses(list);
      if (list[0]) setCourseId(list[0]._id);
    }).catch((e) => setError(getErrorMessage(e)));
  }, [user?.role]);

  return { courses, courseId, setCourseId, error, setError };
}
