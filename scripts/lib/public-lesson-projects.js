'use strict';

// The student library owns subject names and destinations. The catalogue adds
// these as children of Lessons, so browsing and search use the same records.
const courseProjects = [
  {
    id: 'ap-art-history',
    parentId: 'lessons-art',
    title: 'AP Art History',
    summary: 'Start with the course and find the AP Art History gallery.',
    path: '/aparthistory/',
  },
  {
    id: 'ap-art-history-gallery',
    parentId: 'lessons-art',
    title: 'AP Art History Gallery',
    summary: 'Study artworks in chronological order and find works required for AP Art History.',
    path: '/modules/aparthistory/gallery/',
  },
];

function publicLessonProjects(subjects) {
  const entries = Object.entries(subjects).map(([id, title]) => ({
    id: 'lessons-' + id,
    parentId: 'learning-modules',
    title,
    summary: 'Browse lessons and printable materials for ' + title + '.',
    path: '/modules/' + id + '/',
    keywords: ['lessons', 'classroom', 'worksheet'],
  }));
  return [...entries, ...courseProjects].map(entry => ({ ...entry, status: 'available', lesson: true }));
}

module.exports = { publicLessonProjects };
