import { useState, useRef } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Card, CardContent } from "@/components/ui/card";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import { Button } from "@/components/ui/button";
import { Camera, Plus, Trash2, ChevronDown, Star, ImageOff } from "lucide-react";
import { pickHeroPhoto } from "@/lib/memberPhotos";
import { useToast } from "@/hooks/use-toast";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const MAX_IMAGES = 4;


interface MemberImageGalleryProps {
  keyId: number;
  editable?: boolean;
}

export function MemberImageGallery({ keyId, editable = false }: MemberImageGalleryProps) {
  const { toast } = useToast();
  const queryClient = useQueryClient();
  const fileRef = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<{ id: string; path: string } | null>(null);
  const [open, setOpen] = useState(false);

  const { data: images = [], isLoading } = useQuery({
    queryKey: ["member-images", keyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_images")
        .select("*")
        .eq("key_id", keyId)
        .order("sort_order");
      if (error) throw error;

      // Generate signed URLs for each image
      const withUrls = await Promise.all(
        (data ?? []).map(async (img) => {
          const { data: urlData } = await supabase.storage
            .from("member-images")
            .createSignedUrl(img.storage_path, 3600);
          return { ...img, signedUrl: urlData?.signedUrl ?? "" };
        })
      );
      return withUrls;
    },
  });

  const { data: heroPreference, isLoading: heroPreferenceLoading } = useQuery({
    queryKey: ["member-hero-preference", keyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("member_chapter_data")
        .select("hero_image_removed")
        .eq("key_id", keyId)
        .maybeSingle();
      if (error) throw error;
      return data;
    },
  });
  const heroImageRemoved = heroPreference?.hero_image_removed ?? false;

  const uploadMutation = useMutation({
    mutationFn: async (file: File) => {
      // Find next available sort_order
      const usedOrders = new Set(images.map((i) => i.sort_order));
      let nextOrder = -1;
      for (let i = 0; i < MAX_IMAGES; i++) {
        if (!usedOrders.has(i)) { nextOrder = i; break; }
      }
      if (nextOrder === -1) throw new Error("Maximum 4 images allowed");

      const ext = file.name.split(".").pop()?.toLowerCase() || "jpg";
      const path = `${keyId}/${crypto.randomUUID()}.${ext}`;

      const { error: uploadError } = await supabase.storage
        .from("member-images")
        .upload(path, file, { contentType: file.type });
      if (uploadError) throw uploadError;

      const { error: insertError } = await supabase
        .from("member_images")
        .insert({ key_id: keyId, storage_path: path, sort_order: nextOrder });
      if (insertError) throw insertError;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-images", keyId] });
      toast({ title: "Image uploaded" });
    },
    onError: (err: any) => {
      toast({ title: "Upload failed", description: err.message, variant: "destructive" });
    },
  });

  const deleteMutation = useMutation({
    mutationFn: async ({ id, path }: { id: string; path: string }) => {
      await supabase.storage.from("member-images").remove([path]);
      const { error } = await supabase.from("member_images").delete().eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-images", keyId] });
      toast({ title: "Image removed" });
    },
    onError: (err: any) => {
      toast({ title: "Delete failed", description: err.message, variant: "destructive" });
    },
  });

  const heroMutation = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("member_images").update({ is_hero: true }).eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["member-images", keyId] });
      queryClient.invalidateQueries({ queryKey: ["directory-member-images"] });
      queryClient.invalidateQueries({ queryKey: ["member-hero-preference", keyId] });
      queryClient.invalidateQueries({ queryKey: ["directory-chapter-data", keyId] });
      queryClient.invalidateQueries({ queryKey: ["member-chapter-data", keyId] });
      toast({ title: "Hero picture updated" });
    },
    onError: (err: any) => {
      toast({ title: "Could not set hero picture", description: err.message, variant: "destructive" });
    },
  });

  const heroRemovalMutation = useMutation({
    mutationFn: async (removed: boolean) => {
      const query = supabase.from("member_chapter_data");
      const { error } = heroPreference
        ? await query.update({ hero_image_removed: removed }).eq("key_id", keyId)
        : await query.insert({
            key_id: keyId,
            hero_image_removed: removed,
            application_status: null,
            pending_roster_update: null,
          });
      if (error) throw error;
    },
    onSuccess: (_, removed) => {
      queryClient.invalidateQueries({ queryKey: ["member-hero-preference", keyId] });
      queryClient.invalidateQueries({ queryKey: ["directory-chapter-data", keyId] });
      queryClient.invalidateQueries({ queryKey: ["member-chapter-data", keyId] });
      toast({ title: removed ? "Hero picture removed" : "Hero picture restored" });
    },
    onError: (err: any) => {
      toast({ title: "Could not update hero picture", description: err.message, variant: "destructive" });
    },
  });

  const heroId = pickHeroPhoto(images, heroImageRemoved)?.id;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      toast({ title: "Invalid file", description: "Please select an image file.", variant: "destructive" });
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast({ title: "File too large", description: "Maximum size is 5MB.", variant: "destructive" });
      return;
    }
    setUploading(true);
    await uploadMutation.mutateAsync(file);
    setUploading(false);
    // Reset input
    if (fileRef.current) fileRef.current.value = "";
  };

  const getImageUrl = (img: typeof images[number]) => img.signedUrl;

  if (isLoading || heroPreferenceLoading) return null;
  if (!editable && images.length === 0) return null;



  return (
    <div className="border rounded-lg">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CollapsibleTrigger asChild>
          <button className="flex items-center justify-between w-full px-6 py-3 text-left">
            <span className="text-sm font-semibold flex items-center gap-2">
              <Camera className="h-4 w-4 text-muted-foreground" />
              Member Photos*
              {images.length > 0 && (
                <span className="text-xs font-normal text-muted-foreground">({images.length})</span>
              )}
            </span>
            <ChevronDown className={`h-4 w-4 text-muted-foreground transition-transform ${open ? "rotate-180" : ""}`} />
          </button>
        </CollapsibleTrigger>
        <CollapsibleContent>
          <div className="px-6 pb-4 pt-0">
            <div className="grid grid-cols-2 gap-3">
              {images.map((img) => (
                <div key={img.id} className="relative group rounded-lg overflow-hidden border bg-muted aspect-square">
                  <img
                    src={getImageUrl(img)}
                    alt="Aircraft"
                    className="w-full h-full object-cover"
                    loading="lazy"
                  />
                  {img.id === heroId ? (
                    <span className="absolute left-1.5 top-1.5 inline-flex items-center gap-1 rounded-full border-[0.5px] border-secondary bg-background px-2.5 py-1 text-sm font-semibold text-foreground">
                      <Star className="h-3.5 w-3.5 fill-current text-secondary" aria-hidden="true" /> Hero
                    </span>
                  ) : editable && (
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="absolute bottom-1.5 left-1.5 min-h-[44px] bg-background text-base"
                      disabled={heroMutation.isPending}
                      onClick={() => heroMutation.mutate(img.id)}
                    >
                      <Star className="mr-1.5 h-4 w-4" aria-hidden="true" /> Set as hero
                    </Button>
                  )}
                  {editable && (
                    <Button
                      variant="destructive"
                      size="icon"
                      className="absolute top-1.5 right-1.5 h-7 w-7 opacity-0 group-hover:opacity-100 transition-opacity"
                      onClick={() => setDeleteTarget({ id: img.id, path: img.storage_path })}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  )}
                </div>
              ))}

              {editable && images.length < MAX_IMAGES && (
                <button
                  onClick={() => fileRef.current?.click()}
                  disabled={uploading}
                  className="rounded-lg border-2 border-dashed flex flex-col items-center justify-center gap-1.5 aspect-square text-muted-foreground hover:border-primary/50 hover:text-primary transition-colors disabled:opacity-50"
                >
                  {uploading ? (
                    <span className="text-xs animate-pulse">Uploading...</span>
                  ) : (
                    <>
                      <Plus className="h-6 w-6" />
                      <span className="text-xs">Add Photo</span>
                    </>
                  )}
                </button>
              )}
            </div>

            {editable && images.length > 0 && (
              <div className="mt-3 flex flex-col gap-3 border-t-[0.5px] pt-3 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-base text-muted-foreground">
                  {heroImageRemoved
                    ? "Your profile has no hero picture. Your photos are still kept."
                    : "You can remove the banner without deleting any photos."}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  className="min-h-[44px] shrink-0 text-base"
                  disabled={heroRemovalMutation.isPending || heroMutation.isPending}
                  onClick={() => heroRemovalMutation.mutate(!heroImageRemoved)}
                >
                  {heroImageRemoved ? (
                    <><Star className="mr-1.5 h-4 w-4" aria-hidden="true" /> Restore hero picture</>
                  ) : (
                    <><ImageOff className="mr-1.5 h-4 w-4" aria-hidden="true" /> Remove hero picture</>
                  )}
                </Button>
              </div>
            )}

            {editable && (
              <div className="text-xs text-muted-foreground mt-2 space-y-1">
                <p>{images.length}/{MAX_IMAGES} photos · Max 5MB each</p>
                <p>* Shown at the member's directory</p>
                <p>The hero picture is the banner at the top of your profile. Your first photo is used unless you choose another or explicitly remove it.</p>
              </div>
            )}

            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              className="hidden"
              onChange={handleFileChange}
            />

            <AlertDialog open={!!deleteTarget} onOpenChange={() => setDeleteTarget(null)}>
              <AlertDialogContent>
                <AlertDialogHeader>
                  <AlertDialogTitle>Remove photo?</AlertDialogTitle>
                  <AlertDialogDescription>This will permanently delete this image.</AlertDialogDescription>
                </AlertDialogHeader>
                <AlertDialogFooter>
                  <AlertDialogCancel>Cancel</AlertDialogCancel>
                  <AlertDialogAction
                    onClick={() => {
                      if (deleteTarget) deleteMutation.mutate(deleteTarget);
                      setDeleteTarget(null);
                    }}
                  >
                    Delete
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </CollapsibleContent>
      </Collapsible>
    </div>
  );
}
