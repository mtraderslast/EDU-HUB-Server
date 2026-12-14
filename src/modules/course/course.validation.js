import { z } from 'zod';

const YOUTUBE_HOSTS = new Set([
    'youtube.com',
    'www.youtube.com',
    'm.youtube.com',
    'youtu.be',
    'www.youtu.be',
    'youtube-nocookie.com',
    'www.youtube-nocookie.com'
]);

const isYouTubeUrl = (value) => {
    try {
        const parsed = new URL(value);
        const host = parsed.hostname.toLowerCase();

        if (!YOUTUBE_HOSTS.has(host)) {
            return false;
        }

        const normalizedHost = host.replace(/^www\./, '');
        const path = parsed.pathname;

        if (normalizedHost === 'youtu.be') {
            return path.replace(/^\//, '').length > 0;
        }

        return (
            parsed.searchParams.has('v') ||
            path.startsWith('/embed/') ||
            path.startsWith('/live/') ||
            path.startsWith('/shorts/') ||
            path.startsWith('/watch')
        );
    } catch {
        return false;
    }
};

const videoUrlSchema = z
    .string({
        required_error: 'YouTube video URL is required'
    })
    .trim()
    .url('Please provide a valid video URL')
    .refine(isYouTubeUrl, 'Please provide a valid YouTube video URL');

const lessonSchema = z.object({
    title: z
        .string({
            required_error: 'Lesson title is required'
        })
        .trim()
        .min(2, 'Lesson title should be at least 2 characters')
        .max(200, 'Lesson title cannot exceed 200 characters'),
    videoUrl: videoUrlSchema,
    provider: z.literal('youtube').optional().default('youtube'),
    duration: z
        .string()
        .trim()
        .max(30, 'Lesson duration cannot exceed 30 characters')
        .optional()
        .default(''),
    isPreview: z.boolean().optional().default(false),
    order: z.number().int().nonnegative().optional()
});

// Each lesson keeps its own preview flag. Locked is the default.
const normalizeLessons = (lessons) =>
    lessons.map((lesson, index) => ({
        title: lesson.title.trim(),
        videoUrl: lesson.videoUrl.trim(),
        provider: 'youtube',
        duration: String(lesson.duration || '').trim(),
        isPreview: Boolean(lesson.isPreview),
        order: index
    }));

const lessonsSchema = z
    .array(lessonSchema, {
        error: (issue) =>
            issue.input === undefined || issue.input === null
                ? 'At least one lesson is required'
                : undefined
    })
    .min(1, 'At least one lesson is required')
    .max(200, 'A course cannot have more than 200 lessons')
    .transform(normalizeLessons);

export const createCourseZodSchema = z.object({
    title: z
        .string({
            required_error: 'Course title is required'
        })
        .min(3, 'Title should be at least 3 characters')
        .trim(),

    category: z.enum(
        [
            'Development',
            'Technology',
            'Creativity & Design',
            'Professional Development',
            'Sales & Marketing',
            'Freelance Marketplace',
            'Business',
            'Personal Development',
            'Language Learning',
            'Teaching & Academic',
            'Workshop & Live'
        ],
        {
            required_error: 'Category is required',
            invalid_type_error: 'Select a valid category'
        }
    ),

    description: z
        .string({
            required_error: 'Description is required'
        })
        .min(10, 'Description should be at least 10 characters'),

    image: z
        .string({
            required_error: 'Course thumbnail image URL is required'
        })
        .url('Please provide a valid image URL'),

    lessons: lessonsSchema,

    price: z
        .number({
            required_error: 'Price is required',
            invalid_type_error: 'Price must be a number'
        })
        .min(0, 'Price cannot be negative'),

    duration: z.string({
        required_error: 'Duration is required'
    }),

    targetAudience: z
        .array(z.string().min(1, 'Target audience item cannot be empty'))
        .min(1, 'At least one target audience is required'),

    tags: z.array(z.string().trim()).optional().default([]),

    level: z
        .enum(['Beginner', 'Intermediate', 'Advanced', 'All Levels'], {
            invalid_type_error: 'Select a valid level'
        })
        .default('Beginner'),

    whatYouWillLearn: z
        .array(z.string().min(1, 'Learning point cannot be empty'))
        .min(1, 'At least one "what you will learn" point is required'),

    requirements: z
        .array(z.string().min(1, 'Requirement item cannot be empty'))
        .min(1, 'At least one requirement is required'),

    status: z.enum(['Draft', 'Published', 'Archived']).optional(),

    certificateProvided: z.boolean().default(true),

    ratingsAverage: z
        .number()
        .min(0, 'Rating cannot be negative')
        .max(5, 'Rating cannot exceed 5')
        .default(0)
        .optional()
});

export const updateCourseZodSchema = createCourseZodSchema.partial();

const FIELD_LABELS = {
    title: 'Course title',
    category: 'Category',
    description: 'Description',
    image: 'Thumbnail URL',
    price: 'Price',
    duration: 'Duration',
    targetAudience: 'Target audience',
    tags: 'Tags',
    level: 'Level',
    whatYouWillLearn: 'What you will learn',
    requirements: 'Requirements',
    lessons: 'Lessons',
    videoUrl: 'YouTube URL',
    provider: 'Video provider',
    isPreview: 'Free preview',
    order: 'Lesson order',
    certificateProvided: 'Certificate',
    status: 'Status',
    ratingsAverage: 'Rating'
};

const labelForIssuePath = (path = []) => path.reduce((text, part, index) => {
    if (path[index - 1] === 'lessons' && typeof part === 'number') {
        return `Lesson ${part + 1}`;
    }

    if (typeof part === 'number') {
        return `${text} item ${part + 1}`;
    }

    const name = FIELD_LABELS[part] || String(part);
    if (!text) return name;
    if (text.startsWith('Lesson ')) return `${text} ${name}`;
    return name;
}, '');

export const formatCourseValidationError = (error) => {
    const issue = error?.issues?.[0];
    if (!issue) return 'Invalid course details';

    const label = labelForIssuePath(issue.path);

    if (issue.code === 'invalid_type' && (issue.input === undefined || issue.input === null)) {
        return `${label || 'A required field'} is missing. Fill it in and submit again.`;
    }

    return label ? `${label}: ${issue.message}` : issue.message;
};
