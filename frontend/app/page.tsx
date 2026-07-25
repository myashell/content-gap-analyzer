"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import DraggableGarden, { type DraggableGardenHandle } from "@/components/DraggableGarden";
import TopDownGarden from "@/components/garden/TopDownGarden";
import { mergeBedPositions, mergeFlowerPositions, type BedPositions, type FlowerPositions } from "@/components/garden/garden-utils";
import OnboardingPanel, {
  type OnboardingStepId,
} from "@/components/onboarding/OnboardingPanel";
import { createRecommendedPosts } from "@/components/onboarding/PostsStep";
import {
  analyzeContent,
  classifyPost,
  extractLinkedInPost,
  fetchSample,
  fetchSampleImage,
} from "@/lib/api";
import { buildPreviewGarden } from "@/lib/garden-preview";
import type { AnalysisResult, PostEntry, PostTagSource } from "@/lib/types";

export default function Home() {
  const gardenRef = useRef<DraggableGardenHandle>(null);
  const [step, setStep] = useState<OnboardingStepId>(1);
  const [intendedThemes, setIntendedThemes] = useState(["", "", ""]);
  const [currentTopics, setCurrentTopics] = useState("");
  const [naturalTendencies, setNaturalTendencies] = useState("");
  const [posts, setPosts] = useState<PostEntry[]>(createRecommendedPosts());
  const [result, setResult] = useState<AnalysisResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [bedPositions, setBedPositions] = useState<BedPositions>({});
  const [flowerPositions, setFlowerPositions] = useState<FlowerPositions>({});

  const displayGarden = useMemo(
    () => result?.garden ?? buildPreviewGarden(intendedThemes, posts),
    [result, intendedThemes, posts]
  );

  const resolvedFlowerPositions = useMemo(
    () => mergeFlowerPositions(displayGarden, flowerPositions),
    [displayGarden, flowerPositions]
  );

  useEffect(() => {
    setBedPositions((prev) => mergeBedPositions(displayGarden, prev));
  }, [displayGarden]);

  useEffect(() => {
    const themes = activeThemes();
    if (!themes.length) return;

    posts.forEach((post) => {
      if (post.fetchStatus === "success" && post.text.trim() && post.tagStatus === "idle") {
        void runClassification(post.id, post.text);
      }
    });
    // Classify fetched posts once themes are available.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [intendedThemes]);

  const gardenBedNames = useMemo(() => displayGarden.map((bed) => bed.name), [displayGarden]);

  const handleBedPositionChange = (bedName: string, position: { x: number; y: number }) => {
    setBedPositions((prev) => ({ ...prev, [bedName]: position }));
  };

  const handleFlowerPositionChange = useCallback((flowerId: string, position: { x: number; y: number }) => {
    setFlowerPositions((prev) => ({ ...prev, [flowerId]: position }));
  }, []);

  const activeThemes = () =>
    intendedThemes.map((t) => t.trim()).filter(Boolean);

  const runClassification = async (
    id: string,
    text: string,
    themesOverride?: string[]
  ) => {
    const themes = themesOverride ?? activeThemes();
    if (!themes.length || !text.trim()) return;

    setPosts((current) =>
      current.map((post) =>
        post.id === id ? { ...post, tagStatus: "loading", tag: null } : post
      )
    );

    try {
      const tag = await classifyPost(text, themes);
      setPosts((current) =>
        current.map((post) => {
          // Ignore stale responses if the post text changed while classifying.
          if (post.id !== id || post.text !== text) return post;
          return { ...post, tag, tagStatus: "success" };
        })
      );
    } catch {
      setPosts((current) =>
        current.map((post) => {
          if (post.id !== id || post.text !== text) return post;
          return { ...post, tagStatus: "error", tag: null };
        })
      );
    }
  };

  const handleFetchPost = async (id: string, url: string) => {
    try {
      const extracted = await extractLinkedInPost(url);
      setPosts((current) =>
        current.map((post) =>
          post.id === id
            ? {
                ...post,
                linkedinUrl: extracted.source_url,
                text: extracted.text,
                previewUrl: extracted.image_data_url,
                fetchStatus: "success",
                fetchError: null,
              }
            : post
        )
      );
      await runClassification(id, extracted.text);
    } catch (err) {
      setPosts((current) =>
        current.map((post) =>
          post.id === id
            ? {
                ...post,
                fetchStatus: "error",
                fetchError: err instanceof Error ? err.message : "Failed to fetch post",
                text: "",
                previewUrl: null,
                tag: null,
                tagStatus: "idle",
              }
            : post
        )
      );
    }
  };

  const handleSubmit = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const themes = activeThemes();
      const readyPosts = posts.filter(
        (post) => post.fetchStatus === "success" && post.text.trim() && post.previewUrl
      );

      if (!readyPosts.length) {
        throw new Error("Fetch at least one post before analyzing your garden.");
      }

      const formData = new FormData();
      formData.append("intended_themes", JSON.stringify(themes));
      formData.append("current_topics", currentTopics);
      formData.append("natural_tendencies", naturalTendencies);
      formData.append(
        "posts",
        JSON.stringify(
          readyPosts.map((post) => ({
            text: post.text.trim(),
            image_data_url: post.previewUrl,
            linkedin_url: post.linkedinUrl.trim(),
          }))
        )
      );

      const analysis = await analyzeContent(formData);
      setResult(analysis);
      setStep(4);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  };

  const handleTrySample = async () => {
    setLoading(true);
    setError(null);
    setResult(null);

    try {
      const sample = await fetchSample();

      const loadedPosts: PostEntry[] = await Promise.all(
        sample.posts.map(async (p) => {
          const blob = await fetchSampleImage(p.image);
          const dataUrl = await new Promise<string>((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result as string);
            reader.readAsDataURL(blob);
          });
          return {
            id: crypto.randomUUID(),
            linkedinUrl: `sample://${p.image}`,
            text: p.text,
            previewUrl: dataUrl,
            fetchStatus: "success" as const,
            fetchError: null,
            tag: p.category
              ? {
                  category: p.category,
                  source: (p.source === "intended" ? "intended" : "other") as PostTagSource,
                  confidence: 1,
                  reasoning: "Sample dataset",
                }
              : null,
            tagStatus: p.category ? ("success" as const) : ("idle" as const),
          };
        })
      );

      // Apply sample inputs together so the themes effect does not reclassify
      // whatever posts were on screen during image loading. Keep bundled sample
      // category tags — reclassifying here used to overwrite them with results
      // from the previous render's intendedThemes (setState had not flushed).
      setIntendedThemes(sample.intendedThemes);
      setCurrentTopics(sample.currentTopics);
      setNaturalTendencies(sample.naturalTendencies);
      setPosts(loadedPosts);
      setStep(3);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load sample");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="garden-app">
      <DraggableGarden ref={gardenRef}>
        <TopDownGarden
          garden={displayGarden}
          bedPositions={bedPositions}
          flowerPositions={resolvedFlowerPositions}
          onBedPositionChange={handleBedPositionChange}
          onFlowerPositionChange={handleFlowerPositionChange}
        />
      </DraggableGarden>

      <OnboardingPanel
        step={step}
        onStepChange={setStep}
        intendedThemes={intendedThemes}
        currentTopics={currentTopics}
        naturalTendencies={naturalTendencies}
        posts={posts}
        loading={loading}
        error={error}
        result={result}
        garden={displayGarden}
        onThemesChange={setIntendedThemes}
        onCurrentTopicsChange={setCurrentTopics}
        onNaturalTendenciesChange={setNaturalTendencies}
        onPostsChange={setPosts}
        onSubmit={handleSubmit}
        onTrySample={handleTrySample}
        onFetchPost={handleFetchPost}
        onPanToBed={(i) =>
          gardenRef.current?.panToBed(i, gardenBedNames, bedPositions)
        }
        onPanToCenter={() => gardenRef.current?.panToCenter()}
      />
    </div>
  );
}
