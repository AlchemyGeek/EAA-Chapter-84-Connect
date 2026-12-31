export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.1"
  }
  public: {
    Tables: {
      badge_deliveries: {
        Row: {
          created_at: string
          delivered_at: string
          delivered_by: string | null
          delivered_by_name: string | null
          id: string
          key_id: number
          year: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          delivered_at?: string
          delivered_by?: string | null
          delivered_by_name?: string | null
          id?: string
          key_id: number
          year?: number
        }
        Update: {
          created_at?: string
          delivered_at?: string
          delivered_by?: string | null
          delivered_by_name?: string | null
          id?: string
          key_id?: number
          year?: number
        }
        Relationships: []
      }
      briefing_room_items: {
        Row: {
          added_at: string
          category: Database["public"]["Enums"]["briefing_room_category"]
          created_at: string
          created_by: string | null
          edited: boolean
          edited_at: string | null
          edited_by: string | null
          edited_by_name: string | null
          headline: string
          id: string
          image_url: string | null
          published_at: string | null
          search_vector: unknown
          source_name: string
          source_published_at: string | null
          source_url: string
          status: Database["public"]["Enums"]["briefing_room_status"]
          summary: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          added_at?: string
          category: Database["public"]["Enums"]["briefing_room_category"]
          created_at?: string
          created_by?: string | null
          edited?: boolean
          edited_at?: string | null
          edited_by?: string | null
          edited_by_name?: string | null
          headline: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          search_vector?: never
          source_name: string
          source_published_at?: string | null
          source_url: string
          status?: Database["public"]["Enums"]["briefing_room_status"]
          summary: string
          updated_at?: string
        }
        Update: {
          added_at?: string
          category?: Database["public"]["Enums"]["briefing_room_category"]
          created_at?: string
          created_by?: string | null
          edited?: boolean
          edited_at?: string | null
          edited_by?: string | null
          edited_by_name?: string | null
          headline?: string
          id?: string
          image_url?: string | null
          published_at?: string | null
          search_vector?: never
          source_name?: string
          source_published_at?: string | null
          source_url?: string
          status?: Database["public"]["Enums"]["briefing_room_status"]
          summary?: string
          updated_at?: string
        }
        Relationships: []
      }
      briefing_room_settings: {
        Row: {
          auto_publish: boolean
          created_at: string
          id: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auto_publish?: boolean
          created_at?: string
          id?: number
          updated_at?: string
        }
        Update: {
          auto_publish?: boolean
          created_at?: string
          id?: number
          updated_at?: string
        }
        Relationships: []
      }
      buddy_assignments: {
        Row: {
          application_id: string
          assigned_at: string
          created_at: string
          graduated_at: string | null
          id: string
          volunteer_key_id: number
        }
        ComputedFields: never
        Insert: {
          application_id: string
          assigned_at?: string
          created_at?: string
          graduated_at?: string | null
          id?: string
          volunteer_key_id: number
        }
        Update: {
          application_id?: string
          assigned_at?: string
          created_at?: string
          graduated_at?: string | null
          id?: string
          volunteer_key_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "buddy_assignments_application_id_fkey"
            columns: ["application_id"]
            isOneToOne: true
            referencedRelation: "new_member_applications"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "buddy_assignments_volunteer_key_id_fkey"
            columns: ["volunteer_key_id"]
            isOneToOne: false
            referencedRelation: "buddy_volunteers"
            referencedColumns: ["key_id"]
          },
        ]
      }
      buddy_email_log: {
        Row: {
          assignment_id: string
          email_type: string
          id: string
          sent_at: string
        }
        ComputedFields: never
        Insert: {
          assignment_id: string
          email_type: string
          id?: string
          sent_at?: string
        }
        Update: {
          assignment_id?: string
          email_type?: string
          id?: string
          sent_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "buddy_email_log_assignment_id_fkey"
            columns: ["assignment_id"]
            isOneToOne: false
            referencedRelation: "buddy_assignments"
            referencedColumns: ["id"]
          },
        ]
      }
      buddy_email_templates: {
        Row: {
          body: string
          id: string
          subject: string
          template_key: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          body: string
          id?: string
          subject: string
          template_key: string
          updated_at?: string
        }
        Update: {
          body?: string
          id?: string
          subject?: string
          template_key?: string
          updated_at?: string
        }
        Relationships: []
      }
      buddy_volunteers: {
        Row: {
          created_at: string
          id: string
          key_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: number
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: number
        }
        Relationships: []
      }
      chapter_fees: {
        Row: {
          amount: number
          created_at: string
          id: string
          name: string
          payment_url: string | null
          sort_order: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          id?: string
          name: string
          payment_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Update: {
          amount?: number
          created_at?: string
          id?: string
          name?: string
          payment_url?: string | null
          sort_order?: number
          updated_at?: string
        }
        Relationships: []
      }
      chapter_leadership: {
        Row: {
          created_at: string
          id: string
          key_id: number
          role: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: number
          role: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: number
          role?: string
        }
        Relationships: []
      }
      classified_photos: {
        Row: {
          classified_id: string
          created_at: string
          id: string
          sort_order: number
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          classified_id: string
          created_at?: string
          id?: string
          sort_order?: number
          storage_path: string
        }
        Update: {
          classified_id?: string
          created_at?: string
          id?: string
          sort_order?: number
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "classified_photos_classified_id_fkey"
            columns: ["classified_id"]
            isOneToOne: false
            referencedRelation: "classifieds"
            referencedColumns: ["id"]
          },
        ]
      }
      classifieds: {
        Row: {
          author_email: string
          author_key_id: number
          author_name: string
          author_phone: string | null
          author_phone_visible: boolean
          category: Database["public"]["Enums"]["classified_category"]
          created_at: string
          description: string
          expires_at: string
          id: string
          links: NonNullable<Json>
          posted_at: string
          price: number | null
          status: Database["public"]["Enums"]["classified_status"]
          tags: string[]
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_email: string
          author_key_id: number
          author_name: string
          author_phone?: string | null
          author_phone_visible?: boolean
          category: Database["public"]["Enums"]["classified_category"]
          created_at?: string
          description: string
          expires_at: string
          id?: string
          links?: NonNullable<Json>
          posted_at?: string
          price?: number | null
          status?: Database["public"]["Enums"]["classified_status"]
          tags?: string[]
          title: string
          updated_at?: string
        }
        Update: {
          author_email?: string
          author_key_id?: number
          author_name?: string
          author_phone?: string | null
          author_phone_visible?: boolean
          category?: Database["public"]["Enums"]["classified_category"]
          created_at?: string
          description?: string
          expires_at?: string
          id?: string
          links?: NonNullable<Json>
          posted_at?: string
          price?: number | null
          status?: Database["public"]["Enums"]["classified_status"]
          tags?: string[]
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      dues_payments: {
        Row: {
          amount: number
          created_at: string
          exported: boolean
          id: string
          key_id: number
          method: string
          method_code: string
          new_expiration_date: string
          old_expiration_date: string | null
          old_standing: string | null
          payment_date: string
          previous_payment_note: string | null
          recorded_by: string | null
          recorded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          exported?: boolean
          id?: string
          key_id: number
          method: string
          method_code: string
          new_expiration_date: string
          old_expiration_date?: string | null
          old_standing?: string | null
          payment_date?: string
          previous_payment_note?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
        }
        Update: {
          amount?: number
          created_at?: string
          exported?: boolean
          id?: string
          key_id?: number
          method?: string
          method_code?: string
          new_expiration_date?: string
          old_expiration_date?: string | null
          old_standing?: string | null
          payment_date?: string
          previous_payment_note?: string | null
          recorded_by?: string | null
          recorded_by_name?: string | null
        }
        Relationships: []
      }
      email_send_log: {
        Row: {
          created_at: string
          error_message: string | null
          id: string
          message_id: string | null
          metadata: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email: string
          status: string
          template_name: string
        }
        Update: {
          created_at?: string
          error_message?: string | null
          id?: string
          message_id?: string | null
          metadata?: Json | null
          recipient_email?: string
          status?: string
          template_name?: string
        }
        Relationships: []
      }
      email_send_state: {
        Row: {
          auth_email_ttl_minutes: number
          batch_size: number
          id: number
          retry_after_until: string | null
          send_delay_ms: number
          transactional_email_ttl_minutes: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Update: {
          auth_email_ttl_minutes?: number
          batch_size?: number
          id?: number
          retry_after_until?: string | null
          send_delay_ms?: number
          transactional_email_ttl_minutes?: number
          updated_at?: string
        }
        Relationships: []
      }
      email_unsubscribe_tokens: {
        Row: {
          created_at: string
          email: string
          id: string
          token: string
          used_at: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          token: string
          used_at?: string | null
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          token?: string
          used_at?: string | null
        }
        Relationships: []
      }
      flyboard_aircraft: {
        Row: {
          created_at: string
          icao24: string | null
          id: string
          registration: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          icao24?: string | null
          id?: string
          registration: string
        }
        Update: {
          created_at?: string
          icao24?: string | null
          id?: string
          registration?: string
        }
        Relationships: []
      }
      flyboard_airports: {
        Row: {
          created_at: string
          elevation_ft: number | null
          ident: string
          is_passport: boolean
          is_washington: boolean
          latitude: number
          longitude: number
          name: string
          passport_region: string | null
          public_use: boolean
          runway_surface: string | null
          state: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          elevation_ft?: number | null
          ident: string
          is_passport?: boolean
          is_washington?: boolean
          latitude: number
          longitude: number
          name: string
          passport_region?: string | null
          public_use?: boolean
          runway_surface?: string | null
          state?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          elevation_ft?: number | null
          ident?: string
          is_passport?: boolean
          is_washington?: boolean
          latitude?: number
          longitude?: number
          name?: string
          passport_region?: string | null
          public_use?: boolean
          runway_surface?: string | null
          state?: string | null
          updated_at?: string
        }
        Relationships: []
      }
      flyboard_chapter_totals: {
        Row: {
          distance_nm: number
          duration_seconds: number
          flights_count: number
          journey_distance_nm: number
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          distance_nm?: number
          duration_seconds?: number
          flights_count?: number
          journey_distance_nm?: number
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          distance_nm?: number
          duration_seconds?: number
          flights_count?: number
          journey_distance_nm?: number
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      flyboard_config: {
        Row: {
          active_provider: string
          created_at: string
          member_launch_date: string | null
          singleton: boolean
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          active_provider?: string
          created_at?: string
          member_launch_date?: string | null
          singleton?: boolean
          updated_at?: string
        }
        Update: {
          active_provider?: string
          created_at?: string
          member_launch_date?: string | null
          singleton?: boolean
          updated_at?: string
        }
        Relationships: []
      }
      flyboard_field_groups: {
        Row: {
          field_ident: string
          group_key: string
        }
        ComputedFields: never
        Insert: {
          field_ident: string
          group_key: string
        }
        Update: {
          field_ident?: string
          group_key?: string
        }
        Relationships: []
      }
      flyboard_field_totals: {
        Row: {
          field_ident: string
          first_member_key_id: number | null
          first_visit: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          field_ident: string
          first_member_key_id?: number | null
          first_visit: string
          updated_at?: string
        }
        Update: {
          field_ident?: string
          first_member_key_id?: number | null
          first_visit?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_field_totals_field_ident_fkey"
            columns: ["field_ident"]
            isOneToOne: true
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_field_totals_first_member_key_id_fkey"
            columns: ["first_member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_flight_dismissals: {
        Row: {
          created_at: string
          flight_id: string
          key_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          flight_id: string
          key_id: number
        }
        Update: {
          created_at?: string
          flight_id?: string
          key_id?: number
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_flight_dismissals_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "flyboard_flights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_flight_dismissals_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_flights: {
        Row: {
          aircraft_id: string
          arrival_field: string | null
          arrival_time: string
          counted: boolean
          created_at: string
          departure_field: string | null
          departure_time: string
          distance_nm: number
          duration_seconds: number
          flight_date: string
          id: string
          is_rental: boolean
          member_key_id: number | null
          processed_at: string | null
          track_points: Json | null
        }
        ComputedFields: never
        Insert: {
          aircraft_id: string
          arrival_field?: string | null
          arrival_time: string
          counted?: boolean
          created_at?: string
          departure_field?: string | null
          departure_time: string
          distance_nm?: number
          duration_seconds: number
          flight_date: string
          id?: string
          is_rental?: boolean
          member_key_id?: number | null
          processed_at?: string | null
          track_points?: Json | null
        }
        Update: {
          aircraft_id?: string
          arrival_field?: string | null
          arrival_time?: string
          counted?: boolean
          created_at?: string
          departure_field?: string | null
          departure_time?: string
          distance_nm?: number
          duration_seconds?: number
          flight_date?: string
          id?: string
          is_rental?: boolean
          member_key_id?: number | null
          processed_at?: string | null
          track_points?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_flights_aircraft_id_fkey"
            columns: ["aircraft_id"]
            isOneToOne: false
            referencedRelation: "flyboard_aircraft"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_flights_arrival_field_fkey"
            columns: ["arrival_field"]
            isOneToOne: false
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_flights_departure_field_fkey"
            columns: ["departure_field"]
            isOneToOne: false
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_flights_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_journey_stops: {
        Row: {
          latitude: number
          longitude: number
          name: string
          position: number
        }
        ComputedFields: never
        Insert: {
          latitude: number
          longitude: number
          name: string
          position: number
        }
        Update: {
          latitude?: number
          longitude?: number
          name?: string
          position?: number
        }
        Relationships: []
      }
      flyboard_member_aircraft: {
        Row: {
          aircraft_id: string
          created_at: string
          id: string
          key_id: number
          relationship: string
        }
        ComputedFields: never
        Insert: {
          aircraft_id: string
          created_at?: string
          id?: string
          key_id: number
          relationship?: string
        }
        Update: {
          aircraft_id?: string
          created_at?: string
          id?: string
          key_id?: number
          relationship?: string
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_member_aircraft_aircraft_id_fkey"
            columns: ["aircraft_id"]
            isOneToOne: false
            referencedRelation: "flyboard_aircraft"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_member_aircraft_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_member_field_totals: {
        Row: {
          field_ident: string
          first_visit: string
          id: string
          last_aircraft_id: string | null
          last_visit: string
          member_key_id: number | null
          updated_at: string
          visits: number
        }
        ComputedFields: never
        Insert: {
          field_ident: string
          first_visit: string
          id?: string
          last_aircraft_id?: string | null
          last_visit: string
          member_key_id?: number | null
          updated_at?: string
          visits?: number
        }
        Update: {
          field_ident?: string
          first_visit?: string
          id?: string
          last_aircraft_id?: string | null
          last_visit?: string
          member_key_id?: number | null
          updated_at?: string
          visits?: number
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_member_field_totals_field_ident_fkey"
            columns: ["field_ident"]
            isOneToOne: false
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_member_field_totals_last_aircraft_id_fkey"
            columns: ["last_aircraft_id"]
            isOneToOne: false
            referencedRelation: "flyboard_aircraft"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_member_field_totals_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_member_settings: {
        Row: {
          chapter_patches_seen_at: string | null
          created_at: string
          key_id: number
          last_visited_at: string | null
          patches_seen_at: string | null
          show_name: boolean
          updated_at: string
          welcomed_at: string | null
        }
        ComputedFields: never
        Insert: {
          chapter_patches_seen_at?: string | null
          created_at?: string
          key_id: number
          last_visited_at?: string | null
          patches_seen_at?: string | null
          show_name?: boolean
          updated_at?: string
          welcomed_at?: string | null
        }
        Update: {
          chapter_patches_seen_at?: string | null
          created_at?: string
          key_id?: number
          last_visited_at?: string | null
          patches_seen_at?: string | null
          show_name?: boolean
          updated_at?: string
          welcomed_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_member_settings_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: true
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_member_totals: {
        Row: {
          distance_nm: number
          duration_seconds: number
          flights_count: number
          id: string
          member_key_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          distance_nm?: number
          duration_seconds?: number
          flights_count?: number
          id?: string
          member_key_id?: number | null
          updated_at?: string
        }
        Update: {
          distance_nm?: number
          duration_seconds?: number
          flights_count?: number
          id?: string
          member_key_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_member_totals_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_patch_awards: {
        Row: {
          detail: string | null
          earned_at: string
          earned_on: string
          earner_key_id: number | null
          flight_id: string | null
          id: string
          member_key_id: number | null
          patch_id: string
          tier: number
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          detail?: string | null
          earned_at?: string
          earned_on: string
          earner_key_id?: number | null
          flight_id?: string | null
          id?: string
          member_key_id?: number | null
          patch_id: string
          tier?: number
          updated_at?: string
        }
        Update: {
          detail?: string | null
          earned_at?: string
          earned_on?: string
          earner_key_id?: number | null
          flight_id?: string | null
          id?: string
          member_key_id?: number | null
          patch_id?: string
          tier?: number
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_patch_awards_earner_key_id_fkey"
            columns: ["earner_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
          {
            foreignKeyName: "flyboard_patch_awards_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "flyboard_flights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_patch_awards_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
          {
            foreignKeyName: "flyboard_patch_awards_patch_id_fkey"
            columns: ["patch_id"]
            isOneToOne: false
            referencedRelation: "flyboard_patches"
            referencedColumns: ["id"]
          },
        ]
      }
      flyboard_patch_marks: {
        Row: {
          kind: string
          mark: string
          member_key_id: number | null
        }
        ComputedFields: never
        Insert: {
          kind: string
          mark: string
          member_key_id?: number | null
        }
        Update: {
          kind?: string
          mark?: string
          member_key_id?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_patch_marks_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_patch_milestones: {
        Row: {
          awarded_at: string | null
          earned_on: string | null
          flight_id: string | null
          patch_id: string
          threshold: number
        }
        ComputedFields: never
        Insert: {
          awarded_at?: string | null
          earned_on?: string | null
          flight_id?: string | null
          patch_id: string
          threshold: number
        }
        Update: {
          awarded_at?: string | null
          earned_on?: string | null
          flight_id?: string | null
          patch_id?: string
          threshold?: number
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_patch_milestones_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "flyboard_flights"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "flyboard_patch_milestones_patch_id_fkey"
            columns: ["patch_id"]
            isOneToOne: false
            referencedRelation: "flyboard_patches"
            referencedColumns: ["id"]
          },
        ]
      }
      flyboard_patches: {
        Row: {
          color: string
          created_at: string
          description: string
          emblem: string
          end_date: string | null
          gold_threshold: number | null
          hidden: boolean
          id: string
          name: string
          retired_at: string | null
          scope: string
          silver_threshold: number | null
          sort_order: number
          start_date: string | null
          tier_unit: string | null
          tiered: boolean
        }
        ComputedFields: never
        Insert: {
          color: string
          created_at?: string
          description: string
          emblem: string
          end_date?: string | null
          gold_threshold?: number | null
          hidden?: boolean
          id: string
          name: string
          retired_at?: string | null
          scope: string
          silver_threshold?: number | null
          sort_order?: number
          start_date?: string | null
          tier_unit?: string | null
          tiered?: boolean
        }
        Update: {
          color?: string
          created_at?: string
          description?: string
          emblem?: string
          end_date?: string | null
          gold_threshold?: number | null
          hidden?: boolean
          id?: string
          name?: string
          retired_at?: string | null
          scope?: string
          silver_threshold?: number | null
          sort_order?: number
          start_date?: string | null
          tier_unit?: string | null
          tiered?: boolean
        }
        Relationships: []
      }
      flyboard_provider_observations: {
        Row: {
          fetched_at: string
          flight_id: string
          id: string
          provider: string
          provider_flight_key: string
          raw_payload: Json | null
        }
        ComputedFields: never
        Insert: {
          fetched_at?: string
          flight_id: string
          id?: string
          provider: string
          provider_flight_key: string
          raw_payload?: Json | null
        }
        Update: {
          fetched_at?: string
          flight_id?: string
          id?: string
          provider?: string
          provider_flight_key?: string
          raw_payload?: Json | null
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_provider_observations_flight_id_fkey"
            columns: ["flight_id"]
            isOneToOne: false
            referencedRelation: "flyboard_flights"
            referencedColumns: ["id"]
          },
        ]
      }
      flyboard_route_totals: {
        Row: {
          arrival_field: string
          departure_field: string
          first_flight: string
          flights_count: number
          id: string
          is_chapter_total: boolean
          last_flight: string
          member_key_id: number | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          arrival_field: string
          departure_field: string
          first_flight: string
          flights_count?: number
          id?: string
          is_chapter_total?: boolean
          last_flight: string
          member_key_id?: number | null
          updated_at?: string
        }
        Update: {
          arrival_field?: string
          departure_field?: string
          first_flight?: string
          flights_count?: number
          id?: string
          is_chapter_total?: boolean
          last_flight?: string
          member_key_id?: number | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "flyboard_route_totals_arrival_field_fkey"
            columns: ["arrival_field"]
            isOneToOne: false
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_route_totals_departure_field_fkey"
            columns: ["departure_field"]
            isOneToOne: false
            referencedRelation: "flyboard_airports"
            referencedColumns: ["ident"]
          },
          {
            foreignKeyName: "flyboard_route_totals_member_key_id_fkey"
            columns: ["member_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      flyboard_sync_runs: {
        Row: {
          completed_at: string | null
          details: NonNullable<Json>
          error_message: string | null
          flights_added: number
          id: string
          provider: string
          started_at: string
          status: string
        }
        ComputedFields: never
        Insert: {
          completed_at?: string | null
          details?: NonNullable<Json>
          error_message?: string | null
          flights_added?: number
          id?: string
          provider: string
          started_at?: string
          status: string
        }
        Update: {
          completed_at?: string | null
          details?: NonNullable<Json>
          error_message?: string | null
          flights_added?: number
          id?: string
          provider?: string
          started_at?: string
          status?: string
        }
        Relationships: []
      }
      flyboard_welcome_dismissals: {
        Row: {
          dismissed_at: string
          user_id: string
        }
        ComputedFields: never
        Insert: {
          dismissed_at?: string
          user_id?: string
        }
        Update: {
          dismissed_at?: string
          user_id?: string
        }
        Relationships: []
      }
      flyboard_year_distance_flights: {
        Row: {
          distance_nm: number
          flight_date: string
          flight_id: string
          updated_at: string
          year: number
        }
        ComputedFields: never
        Insert: {
          distance_nm: number
          flight_date: string
          flight_id: string
          updated_at?: string
          year: number
        }
        Update: {
          distance_nm?: number
          flight_date?: string
          flight_id?: string
          updated_at?: string
          year?: number
        }
        Relationships: []
      }
      hangar_talk_member_tags: {
        Row: {
          created_at: string
          key_id: number
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          key_id: number
          tag_id: string
        }
        Update: {
          created_at?: string
          key_id?: number
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_member_tags_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
          {
            foreignKeyName: "hangar_talk_member_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      hangar_talk_post_images: {
        Row: {
          created_at: string
          id: string
          position: number
          post_id: string
          storage_path: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          position?: number
          post_id: string
          storage_path: string
        }
        Update: {
          created_at?: string
          id?: string
          position?: number
          post_id?: string
          storage_path?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_post_images_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      hangar_talk_post_tags: {
        Row: {
          created_at: string
          post_id: string
          tag_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          post_id: string
          tag_id: string
        }
        Update: {
          created_at?: string
          post_id?: string
          tag_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_post_tags_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_posts"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "hangar_talk_post_tags_tag_id_fkey"
            columns: ["tag_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_tags"
            referencedColumns: ["id"]
          },
        ]
      }
      hangar_talk_posts: {
        Row: {
          author_key_id: number
          body: string
          created_at: string
          id: string
          last_activity_at: string
          resolved_at: string | null
          title: string
          type: Database["public"]["Enums"]["hangar_talk_post_type"]
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_key_id: number
          body: string
          created_at?: string
          id?: string
          last_activity_at?: string
          resolved_at?: string | null
          title: string
          type: Database["public"]["Enums"]["hangar_talk_post_type"]
          updated_at?: string
        }
        Update: {
          author_key_id?: number
          body?: string
          created_at?: string
          id?: string
          last_activity_at?: string
          resolved_at?: string | null
          title?: string
          type?: Database["public"]["Enums"]["hangar_talk_post_type"]
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_posts_author_key_id_fkey"
            columns: ["author_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      hangar_talk_replies: {
        Row: {
          author_key_id: number
          body: string
          created_at: string
          id: string
          image_storage_path: string | null
          post_id: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          author_key_id: number
          body: string
          created_at?: string
          id?: string
          image_storage_path?: string | null
          post_id: string
          updated_at?: string
        }
        Update: {
          author_key_id?: number
          body?: string
          created_at?: string
          id?: string
          image_storage_path?: string | null
          post_id?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_replies_author_key_id_fkey"
            columns: ["author_key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
          {
            foreignKeyName: "hangar_talk_replies_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      hangar_talk_subscriptions: {
        Row: {
          created_at: string
          id: string
          key_id: number
          last_notified_at: string | null
          post_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: number
          last_notified_at?: string | null
          post_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: number
          last_notified_at?: string | null
          post_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "hangar_talk_subscriptions_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: false
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
          {
            foreignKeyName: "hangar_talk_subscriptions_post_id_fkey"
            columns: ["post_id"]
            isOneToOne: false
            referencedRelation: "hangar_talk_posts"
            referencedColumns: ["id"]
          },
        ]
      }
      hangar_talk_tags: {
        Row: {
          created_at: string
          created_by: string | null
          id: string
          label: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          id?: string
          label: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          id?: string
          label?: string
          updated_at?: string
        }
        Relationships: []
      }
      member_chapter_data: {
        Row: {
          application_status: string | null
          aviation_visible_in_directory: boolean
          chapter_payment_method: string | null
          chapter_payment_notes: string | null
          contact_visible_in_directory: boolean
          created_at: string
          hero_image_removed: boolean
          hidden_from_directory: boolean
          id: string
          internal_notes: string | null
          key_id: number
          pending_roster_update: boolean | null
          renting: boolean
          updated_at: string
          volunteer_notes: string | null
          volunteering_visible_in_directory: boolean
        }
        ComputedFields: never
        Insert: {
          application_status?: string | null
          aviation_visible_in_directory?: boolean
          chapter_payment_method?: string | null
          chapter_payment_notes?: string | null
          contact_visible_in_directory?: boolean
          created_at?: string
          hero_image_removed?: boolean
          hidden_from_directory?: boolean
          id?: string
          internal_notes?: string | null
          key_id: number
          pending_roster_update?: boolean | null
          renting?: boolean
          updated_at?: string
          volunteer_notes?: string | null
          volunteering_visible_in_directory?: boolean
        }
        Update: {
          application_status?: string | null
          aviation_visible_in_directory?: boolean
          chapter_payment_method?: string | null
          chapter_payment_notes?: string | null
          contact_visible_in_directory?: boolean
          created_at?: string
          hero_image_removed?: boolean
          hidden_from_directory?: boolean
          id?: string
          internal_notes?: string | null
          key_id?: number
          pending_roster_update?: boolean | null
          renting?: boolean
          updated_at?: string
          volunteer_notes?: string | null
          volunteering_visible_in_directory?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "member_chapter_data_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: true
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      member_engagement_events: {
        Row: {
          created_at: string
          event_type: string
          id: string
          key_id: number
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          event_type: string
          id?: string
          key_id: number
        }
        Update: {
          created_at?: string
          event_type?: string
          id?: string
          key_id?: number
        }
        Relationships: []
      }
      member_images: {
        Row: {
          caption: string | null
          created_at: string
          id: string
          is_hero: boolean
          key_id: number
          sort_order: number
          storage_path: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          caption?: string | null
          created_at?: string
          id?: string
          is_hero?: boolean
          key_id: number
          sort_order?: number
          storage_path: string
          updated_at?: string
        }
        Update: {
          caption?: string | null
          created_at?: string
          id?: string
          is_hero?: boolean
          key_id?: number
          sort_order?: number
          storage_path?: string
          updated_at?: string
        }
        Relationships: []
      }
      member_profile_reminders: {
        Row: {
          disabled: boolean
          key_id: number
          last_reminded_at: string | null
        }
        ComputedFields: never
        Insert: {
          disabled?: boolean
          key_id: number
          last_reminded_at?: string | null
        }
        Update: {
          disabled?: boolean
          key_id?: number
          last_reminded_at?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "member_profile_reminders_key_id_fkey"
            columns: ["key_id"]
            isOneToOne: true
            referencedRelation: "roster_members"
            referencedColumns: ["key_id"]
          },
        ]
      }
      new_member_applications: {
        Row: {
          address: string
          archived_at: string | null
          archived_by: string | null
          archived_by_name: string | null
          city: string
          created_at: string
          date_of_birth: string | null
          eaa_number: string
          eaa_verified: boolean
          email: string
          fee_amount: number
          fees_verified: boolean
          first_name: string
          id: string
          last_name: string
          membership_type: string
          processed: boolean
          processed_at: string | null
          quarter_applied: string
          reminder_sent_at: string | null
          roster_key_id: number | null
          state: string
          welcome_sent_at: string | null
          zip_code: string
        }
        ComputedFields: never
        Insert: {
          address: string
          archived_at?: string | null
          archived_by?: string | null
          archived_by_name?: string | null
          city: string
          created_at?: string
          date_of_birth?: string | null
          eaa_number: string
          eaa_verified?: boolean
          email: string
          fee_amount?: number
          fees_verified?: boolean
          first_name: string
          id?: string
          last_name: string
          membership_type?: string
          processed?: boolean
          processed_at?: string | null
          quarter_applied: string
          reminder_sent_at?: string | null
          roster_key_id?: number | null
          state: string
          welcome_sent_at?: string | null
          zip_code: string
        }
        Update: {
          address?: string
          archived_at?: string | null
          archived_by?: string | null
          archived_by_name?: string | null
          city?: string
          created_at?: string
          date_of_birth?: string | null
          eaa_number?: string
          eaa_verified?: boolean
          email?: string
          fee_amount?: number
          fees_verified?: boolean
          first_name?: string
          id?: string
          last_name?: string
          membership_type?: string
          processed?: boolean
          processed_at?: string | null
          quarter_applied?: string
          reminder_sent_at?: string | null
          roster_key_id?: number | null
          state?: string
          welcome_sent_at?: string | null
          zip_code?: string
        }
        Relationships: []
      }
      newsletters: {
        Row: {
          created_at: string
          extracted_text: string | null
          extraction_error: string | null
          extraction_status: string
          id: string
          issue_date: string
          search_vector: unknown
          storage_path: string
          title: string
          updated_at: string
          uploaded_by: string | null
          uploaded_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          extracted_text?: string | null
          extraction_error?: string | null
          extraction_status?: string
          id?: string
          issue_date: string
          search_vector?: never
          storage_path: string
          title: string
          updated_at?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
        }
        Update: {
          created_at?: string
          extracted_text?: string | null
          extraction_error?: string | null
          extraction_status?: string
          id?: string
          issue_date?: string
          search_vector?: never
          storage_path?: string
          title?: string
          updated_at?: string
          uploaded_by?: string | null
          uploaded_by_name?: string | null
        }
        Relationships: []
      }
      pending_user_roles: {
        Row: {
          created_at: string
          email: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
        }
        Relationships: []
      }
      proxy_votes_2026: {
        Row: {
          action: string
          created_at: string
          id: string
          key_id: number
          member_name: string
        }
        ComputedFields: never
        Insert: {
          action: string
          created_at?: string
          id?: string
          key_id: number
          member_name: string
        }
        Update: {
          action?: string
          created_at?: string
          id?: string
          key_id?: number
          member_name?: string
        }
        Relationships: []
      }
      resource_links: {
        Row: {
          category: string
          created_at: string
          description: string | null
          id: string
          name: string
          sort_order: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          category?: string
          created_at?: string
          description?: string | null
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      roster_import_changes: {
        Row: {
          change_type: string
          created_at: string
          eaa_number: string | null
          field_name: string | null
          first_name: string | null
          id: string
          import_id: string
          key_id: number
          last_name: string | null
          new_value: string | null
          old_value: string | null
        }
        ComputedFields: never
        Insert: {
          change_type: string
          created_at?: string
          eaa_number?: string | null
          field_name?: string | null
          first_name?: string | null
          id?: string
          import_id: string
          key_id: number
          last_name?: string | null
          new_value?: string | null
          old_value?: string | null
        }
        Update: {
          change_type?: string
          created_at?: string
          eaa_number?: string | null
          field_name?: string | null
          first_name?: string | null
          id?: string
          import_id?: string
          key_id?: number
          last_name?: string | null
          new_value?: string | null
          old_value?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "roster_import_changes_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "roster_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_imports: {
        Row: {
          added_count: number | null
          file_name: string | null
          id: string
          imported_at: string
          imported_by: string | null
          modified_count: number | null
          record_count: number | null
          removed_count: number | null
          status: string | null
        }
        ComputedFields: never
        Insert: {
          added_count?: number | null
          file_name?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          modified_count?: number | null
          record_count?: number | null
          removed_count?: number | null
          status?: string | null
        }
        Update: {
          added_count?: number | null
          file_name?: string | null
          id?: string
          imported_at?: string
          imported_by?: string | null
          modified_count?: number | null
          record_count?: number | null
          removed_count?: number | null
          status?: string | null
        }
        Relationships: []
      }
      roster_member_snapshots: {
        Row: {
          created_at: string
          id: string
          import_id: string
          key_id: number
          snapshot: NonNullable<Json>
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          import_id: string
          key_id: number
          snapshot: NonNullable<Json>
        }
        Update: {
          created_at?: string
          id?: string
          import_id?: string
          key_id?: number
          snapshot?: NonNullable<Json>
        }
        Relationships: [
          {
            foreignKeyName: "roster_member_snapshots_import_id_fkey"
            columns: ["import_id"]
            isOneToOne: false
            referencedRelation: "roster_imports"
            referencedColumns: ["id"]
          },
        ]
      }
      roster_members: {
        Row: {
          address_private: boolean | null
          admin_level_desc: string | null
          aircraft_built: string | null
          aircraft_owned: string | null
          aircraft_project: string | null
          aptify_id: number | null
          background_check: string | null
          birth_date: string | null
          cell_phone: string | null
          cell_phone_private: boolean | null
          chapter_name: string | null
          chapter_number: string | null
          chapter_type: string | null
          country: string | null
          created_at: string
          current_joined_on_date: string | null
          current_standing: string | null
          date_added: string | null
          date_updated: string | null
          eaa_expiration: string | null
          eaa_number: string | null
          eagle_flight_volunteer: boolean | null
          eagle_pilot: boolean | null
          email: string | null
          email_private: boolean | null
          expiration_date: string | null
          first_name: string | null
          gender: string | null
          home_phone: string | null
          home_phone_private: boolean | null
          imc: boolean | null
          key_id: number
          last_import_id: string | null
          last_name: string | null
          member_type: string | null
          nickname: string | null
          other_info: string | null
          preferred_city: string | null
          preferred_state: string | null
          ratings: string | null
          spouse: string | null
          street_address_1: string | null
          street_address_2: string | null
          udf1: string | null
          udf1_text: string | null
          udf2: string | null
          udf2_text: string | null
          udf3: string | null
          udf3_text: string | null
          udf4: string | null
          udf4_text: string | null
          udf5: string | null
          udf5_text: string | null
          updated_at: string
          updated_by: string | null
          username: string | null
          vmc: boolean | null
          young_eagle_pilot: boolean | null
          young_eagle_volunteer: boolean | null
          youth_protection: string | null
          zip_code: string | null
        }
        ComputedFields: never
        Insert: {
          address_private?: boolean | null
          admin_level_desc?: string | null
          aircraft_built?: string | null
          aircraft_owned?: string | null
          aircraft_project?: string | null
          aptify_id?: number | null
          background_check?: string | null
          birth_date?: string | null
          cell_phone?: string | null
          cell_phone_private?: boolean | null
          chapter_name?: string | null
          chapter_number?: string | null
          chapter_type?: string | null
          country?: string | null
          created_at?: string
          current_joined_on_date?: string | null
          current_standing?: string | null
          date_added?: string | null
          date_updated?: string | null
          eaa_expiration?: string | null
          eaa_number?: string | null
          eagle_flight_volunteer?: boolean | null
          eagle_pilot?: boolean | null
          email?: string | null
          email_private?: boolean | null
          expiration_date?: string | null
          first_name?: string | null
          gender?: string | null
          home_phone?: string | null
          home_phone_private?: boolean | null
          imc?: boolean | null
          key_id: number
          last_import_id?: string | null
          last_name?: string | null
          member_type?: string | null
          nickname?: string | null
          other_info?: string | null
          preferred_city?: string | null
          preferred_state?: string | null
          ratings?: string | null
          spouse?: string | null
          street_address_1?: string | null
          street_address_2?: string | null
          udf1?: string | null
          udf1_text?: string | null
          udf2?: string | null
          udf2_text?: string | null
          udf3?: string | null
          udf3_text?: string | null
          udf4?: string | null
          udf4_text?: string | null
          udf5?: string | null
          udf5_text?: string | null
          updated_at?: string
          updated_by?: string | null
          username?: string | null
          vmc?: boolean | null
          young_eagle_pilot?: boolean | null
          young_eagle_volunteer?: boolean | null
          youth_protection?: string | null
          zip_code?: string | null
        }
        Update: {
          address_private?: boolean | null
          admin_level_desc?: string | null
          aircraft_built?: string | null
          aircraft_owned?: string | null
          aircraft_project?: string | null
          aptify_id?: number | null
          background_check?: string | null
          birth_date?: string | null
          cell_phone?: string | null
          cell_phone_private?: boolean | null
          chapter_name?: string | null
          chapter_number?: string | null
          chapter_type?: string | null
          country?: string | null
          created_at?: string
          current_joined_on_date?: string | null
          current_standing?: string | null
          date_added?: string | null
          date_updated?: string | null
          eaa_expiration?: string | null
          eaa_number?: string | null
          eagle_flight_volunteer?: boolean | null
          eagle_pilot?: boolean | null
          email?: string | null
          email_private?: boolean | null
          expiration_date?: string | null
          first_name?: string | null
          gender?: string | null
          home_phone?: string | null
          home_phone_private?: boolean | null
          imc?: boolean | null
          key_id?: number
          last_import_id?: string | null
          last_name?: string | null
          member_type?: string | null
          nickname?: string | null
          other_info?: string | null
          preferred_city?: string | null
          preferred_state?: string | null
          ratings?: string | null
          spouse?: string | null
          street_address_1?: string | null
          street_address_2?: string | null
          udf1?: string | null
          udf1_text?: string | null
          udf2?: string | null
          udf2_text?: string | null
          udf3?: string | null
          udf3_text?: string | null
          udf4?: string | null
          udf4_text?: string | null
          udf5?: string | null
          udf5_text?: string | null
          updated_at?: string
          updated_by?: string | null
          username?: string | null
          vmc?: boolean | null
          young_eagle_pilot?: boolean | null
          young_eagle_volunteer?: boolean | null
          youth_protection?: string | null
          zip_code?: string | null
        }
        Relationships: []
      }
      roster_sync_checkpoints: {
        Row: {
          id: string
          payments_marked: number
          synced_at: string
          synced_by: string | null
          synced_by_name: string | null
        }
        ComputedFields: never
        Insert: {
          id?: string
          payments_marked?: number
          synced_at?: string
          synced_by?: string | null
          synced_by_name?: string | null
        }
        Update: {
          id?: string
          payments_marked?: number
          synced_at?: string
          synced_by?: string | null
          synced_by_name?: string | null
        }
        Relationships: []
      }
      site_links: {
        Row: {
          created_at: string
          id: string
          name: string
          sort_order: number
          updated_at: string
          url: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          name: string
          sort_order?: number
          updated_at?: string
          url: string
        }
        Update: {
          created_at?: string
          id?: string
          name?: string
          sort_order?: number
          updated_at?: string
          url?: string
        }
        Relationships: []
      }
      squawk_entries: {
        Row: {
          created_at: string
          created_by: string | null
          expires_at: string
          id: string
          link: string | null
          message: string | null
          title: string
          type: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by?: string | null
          expires_at: string
          id?: string
          link?: string | null
          message?: string | null
          title: string
          type: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by?: string | null
          expires_at?: string
          id?: string
          link?: string | null
          message?: string | null
          title?: string
          type?: string
          updated_at?: string
        }
        Relationships: []
      }
      suppressed_emails: {
        Row: {
          created_at: string
          email: string
          id: string
          metadata: Json | null
          reason: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          email: string
          id?: string
          metadata?: Json | null
          reason: string
        }
        Update: {
          created_at?: string
          email?: string
          id?: string
          metadata?: Json | null
          reason?: string
        }
        Relationships: []
      }
      survey_responses: {
        Row: {
          answers: NonNullable<Json>
          id: string
          submitted_at: string
          survey_key: string
        }
        ComputedFields: never
        Insert: {
          answers?: NonNullable<Json>
          id?: string
          submitted_at?: string
          survey_key: string
        }
        Update: {
          answers?: NonNullable<Json>
          id?: string
          submitted_at?: string
          survey_key?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
      volunteering_applications: {
        Row: {
          created_at: string
          id: string
          key_id: number
          member_email: string | null
          member_name: string
          member_phone: string | null
          opportunity_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: number
          member_email?: string | null
          member_name?: string
          member_phone?: string | null
          opportunity_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: number
          member_email?: string | null
          member_name?: string
          member_phone?: string | null
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteering_applications_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "volunteering_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
      volunteering_opportunities: {
        Row: {
          created_at: string
          created_by_key_id: number
          created_by_name: string
          description: string
          id: string
          num_volunteers: number
          status: string
          title: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          created_by_key_id: number
          created_by_name?: string
          description?: string
          id?: string
          num_volunteers?: number
          status?: string
          title: string
          updated_at?: string
        }
        Update: {
          created_at?: string
          created_by_key_id?: number
          created_by_name?: string
          description?: string
          id?: string
          num_volunteers?: number
          status?: string
          title?: string
          updated_at?: string
        }
        Relationships: []
      }
      volunteering_opportunity_contacts: {
        Row: {
          created_at: string
          id: string
          key_id: number
          opportunity_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          key_id: number
          opportunity_id: string
        }
        Update: {
          created_at?: string
          id?: string
          key_id?: number
          opportunity_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "volunteering_opportunity_contacts_opportunity_id_fkey"
            columns: ["opportunity_id"]
            isOneToOne: false
            referencedRelation: "volunteering_opportunities"
            referencedColumns: ["id"]
          },
        ]
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      check_email_and_eaa_in_roster: {
        Args: { _eaa_number: string; _email: string }
        Returns: boolean
      }
      check_email_in_roster: { Args: { _email: string }; Returns: boolean }
      claim_profile_reminder: { Args: { _key_id: number }; Returns: boolean }
      delete_incomplete_application: {
        Args: { _application_id: string }
        Returns: undefined
      }
      dues_payment_note: {
        Args: { _amount: number; _method_code: string; _payment_date: string }
        Returns: string
      }
      engagement_by_member: {
        Args: Record<PropertyKey, never>
        Returns: {
          email: string
          events_30d: number
          events_7d: number
          first_name: string
          key_id: number
          last_name: string
          last_seen: string
          nickname: string
          total_events: number
        }[]
      }
      engagement_by_page: {
        Args: { _days?: number }
        Returns: {
          members: number
          page: string
          visits: number
        }[]
      }
      engagement_kpis: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_30d: number
          active_7d: number
          dormant_60d: number
          highly_engaged_30d: number
          service_page_views_30d: number
          total_active_members: number
        }[]
      }
      engagement_trend: {
        Args: Record<PropertyKey, never>
        Returns: {
          active_members: number
          week_start: string
        }[]
      }
      flyboard_activity: {
        Args: { _days?: number; _include_examples?: boolean }
        Returns: Json
      }
      flyboard_activity_summary: {
        Args: {
          _days?: number
          _include_examples?: boolean
          _my_flights_only?: boolean
        }
        Returns: Json
      }
      flyboard_attribute_flight: {
        Args: { _flight_id: string; _member_key_id: number }
        Returns: undefined
      }
      flyboard_award: {
        Args: {
          _field?: string
          _flight: string
          _member: number
          _patch: string
          _tier: number
        }
        Returns: undefined
      }
      flyboard_chart_flights: {
        Args: Record<PropertyKey, never>
        Returns: {
          arrival_field: string
          departure_field: string
          example: boolean
          flight_date: string
          id: string
          own: boolean
          track_points: Json
        }[]
      }
      flyboard_chart_routes: {
        Args: Record<PropertyKey, never>
        Returns: {
          arrival_field: string
          departure_field: string
          flights_count: number
          id: string
          own: boolean
        }[]
      }
      flyboard_claim_flight: {
        Args: { _flight_id: string }
        Returns: undefined
      }
      flyboard_cleanup_flights: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      flyboard_count_flight: {
        Args: { _flight_id: string }
        Returns: undefined
      }
      flyboard_current_key_id: {
        Args: Record<PropertyKey, never>
        Returns: number
      }
      flyboard_dismiss_flight: {
        Args: { _flight_id: string }
        Returns: undefined
      }
      flyboard_distance_nm: {
        Args: { _lat1: number; _lat2: number; _lon1: number; _lon2: number }
        Returns: number
      }
      flyboard_evaluate_all: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      flyboard_evaluate_chapter: {
        Args: { _flight: string }
        Returns: undefined
      }
      flyboard_evaluate_flight: {
        Args: { _flight: string }
        Returns: undefined
      }
      flyboard_evaluate_member: { Args: { _m: number }; Returns: undefined }
      flyboard_field_visitors: { Args: { _field: string }; Returns: Json }
      flyboard_icao24: { Args: { _registration: string }; Returns: string }
      flyboard_is_officer: {
        Args: Record<PropertyKey, never>
        Returns: boolean
      }
      flyboard_jackets: { Args: Record<PropertyKey, never>; Returns: Json }
      flyboard_journey: { Args: Record<PropertyKey, never>; Returns: Json }
      flyboard_longest_run: {
        Args: { _kind: string; _member: number }
        Returns: number
      }
      flyboard_matching_flights: {
        Args: { _aircraft_id: string; _date: string }
        Returns: {
          arrival_field: string
          departure_field: string
          departure_time: string
          distance_nm: number
          duration_seconds: number
          example: boolean
          flight_date: string
          id: string
          registration: string
          taken: boolean
        }[]
      }
      flyboard_member_jacket: { Args: { _key_id: number }; Returns: Json }
      flyboard_patch_json: {
        Args: {
          _earner: string
          a: Omit<
            Database["public"]["Tables"]["flyboard_patch_awards"]["Row"],
            Database["public"]["Tables"]["flyboard_patch_awards"]["ComputedFields"]
          >
          p: Omit<
            Database["public"]["Tables"]["flyboard_patches"]["Row"],
            Database["public"]["Tables"]["flyboard_patches"]["ComputedFields"]
          >
        }
        Returns: Json
      }
      flyboard_patch_news: { Args: Record<PropertyKey, never>; Returns: Json }
      flyboard_patch_news_seen: { Args: { _scope: string }; Returns: undefined }
      flyboard_process_flight: {
        Args: { _flight: Json; _provider: string; _provider_key: string }
        Returns: Json
      }
      flyboard_profile_badges: { Args: { _key_id: number }; Returns: Json }
      flyboard_real_flights: {
        Args: Record<PropertyKey, never>
        Returns: {
          aircraft_id: string
          arrival_field: string | null
          arrival_time: string
          counted: boolean
          created_at: string
          departure_field: string | null
          departure_time: string
          distance_nm: number
          duration_seconds: number
          flight_date: string
          id: string
          is_rental: boolean
          member_key_id: number | null
          processed_at: string | null
          track_points: Json | null
        }[]
        SetofOptions: {
          from: "*"
          to: "flyboard_flights"
          isOneToOne: false
          isSetofReturn: true
        }
      }
      flyboard_register_tail: {
        Args: {
          _icao24?: string
          _registration: string
          _relationship?: string
        }
        Returns: string
      }
      flyboard_remove_rental_flight: {
        Args: { _flight_id: string }
        Returns: undefined
      }
      flyboard_rental_flights: {
        Args: Record<PropertyKey, never>
        Returns: {
          arrival_field: string
          departure_field: string
          departure_time: string
          distance_nm: number
          duration_seconds: number
          example: boolean
          flight_date: string
          id: string
          member_name: string
          own: boolean
          registration: string
        }[]
      }
      flyboard_shared_flights: {
        Args: Record<PropertyKey, never>
        Returns: {
          arrival_field: string
          departure_field: string
          departure_time: string
          distance_nm: number
          duration_seconds: number
          example: boolean
          flight_date: string
          id: string
          registration: string
          taken: boolean
        }[]
      }
      flyboard_sync_distance_badge: {
        Args: { _year: number }
        Returns: undefined
      }
      flyboard_sync_participation: {
        Args: { _correct?: boolean; _flight: string }
        Returns: undefined
      }
      flyboard_unregister_tail: {
        Args: { _aircraft_id: string; _relationship?: string }
        Returns: undefined
      }
      flyboard_validate_claim_date: {
        Args: { _date: string }
        Returns: undefined
      }
      flyboard_visit_summary: {
        Args: Record<PropertyKey, never>
        Returns: Json
      }
      flyboard_visited_airports: {
        Args: Record<PropertyKey, never>
        Returns: {
          ident: string
          latitude: number
          longitude: number
          member_count: number
          name: string
        }[]
      }
      flyboard_welcome: { Args: Record<PropertyKey, never>; Returns: Json }
      flyboard_welcome_done: {
        Args: Record<PropertyKey, never>
        Returns: undefined
      }
      get_directory_members: {
        Args: Record<PropertyKey, never>
        Returns: {
          aircraft_built: string
          aircraft_owned: string
          aircraft_project: string
          cell_phone: string
          country: string
          current_standing: string
          eaa_number: string
          eagle_flight_volunteer: boolean
          eagle_pilot: boolean
          email: string
          first_name: string
          home_phone: string
          imc: boolean
          key_id: number
          last_name: string
          member_type: string
          nickname: string
          preferred_city: string
          preferred_state: string
          ratings: string
          street_address_1: string
          street_address_2: string
          vmc: boolean
          young_eagle_pilot: boolean
          young_eagle_volunteer: boolean
          zip_code: string
        }[]
      }
      get_or_create_hangar_talk_tag: {
        Args: { _label: string }
        Returns: string
      }
      get_roster_display_names: {
        Args: { _key_ids: number[] }
        Returns: {
          first_name: string
          key_id: number
          last_name: string
          nickname: string
        }[]
      }
      get_user_emails_by_ids: {
        Args: { _user_ids: string[] }
        Returns: {
          email: string
          user_id: string
        }[]
      }
      get_user_id_by_email: { Args: { _email: string }; Returns: string }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      inactive_members_by_import: {
        Args: Record<PropertyKey, never>
        Returns: {
          imported_at: string
          inactive_count: number
          total_members: number
        }[]
      }
      is_active_member: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_classified_author: { Args: { _key_id: number }; Returns: boolean }
      is_officer: { Args: { _user_email: string }; Returns: boolean }
      is_roster_self: { Args: { _key_id: number }; Returns: boolean }
      mark_roster_data_synced: {
        Args: Record<PropertyKey, never>
        Returns: string
      }
      member_update_own_record: {
        Args: {
          _address_private?: boolean
          _aircraft_built?: string
          _aircraft_owned?: string
          _aircraft_project?: string
          _cell_phone?: string
          _cell_phone_private?: boolean
          _country?: string
          _eagle_flight_volunteer?: boolean
          _eagle_pilot?: boolean
          _email?: string
          _email_private?: boolean
          _home_phone?: string
          _home_phone_private?: boolean
          _key_id: number
          _nickname?: string
          _other_info?: string
          _preferred_city?: string
          _preferred_state?: string
          _ratings?: string
          _spouse?: string
          _street_address_1?: string
          _street_address_2?: string
          _young_eagle_pilot?: boolean
          _young_eagle_volunteer?: boolean
          _zip_code?: string
        }
        Returns: undefined
      }
      membership_statistics_snapshot: {
        Args: { _year: number }
        Returns: {
          created_at: string
          current_standing: string
          date_added: string
          expiration_date: string
          first_name: string
          last_name: string
          member_type: string
          snapshot_imported_at: string
          udf1_text: string
        }[]
      }
      move_member_chapter_records: {
        Args: { _new_key_id: number; _old_key_id: number }
        Returns: number
      }
      officer_email_audience: {
        Args: { _audience: string }
        Returns: {
          email: string
        }[]
      }
      officer_email_audience_missing_count: {
        Args: { _audience: string }
        Returns: number
      }
      promote_pending_roles: {
        Args: { _email: string; _user_id: string }
        Returns: undefined
      }
      reassign_buddy: { Args: { _application_id: string }; Returns: undefined }
      search_newsletters: {
        Args: { _query: string }
        Returns: {
          extraction_status: string
          id: string
          issue_date: string
          match_count: number
          rank: number
          snippet: string
          storage_path: string
          title: string
        }[]
      }
      sync_classifieds_contact: {
        Args: { _key_id: number }
        Returns: undefined
      }
      ts_lexize_words: {
        Args: { _query: string }
        Returns: {
          lexeme: string
        }[]
      }
    }
    Enums: {
      app_role: "admin" | "member" | "officer"
      briefing_room_category:
        | "homebuilding"
        | "safety_regulatory"
        | "industry_news"
        | "events_airshows"
        | "eaa"
      briefing_room_status:
        | "pending_review"
        | "published"
        | "rejected"
        | "archived"
      classified_category:
        | "for-sale"
        | "wanted"
        | "hangar-space"
        | "services"
        | "training"
        | "expertise-help"
        | "free-giveaway"
        | "miscellaneous"
      classified_status: "active" | "expired" | "hidden"
      hangar_talk_post_type: "question" | "help_wanted" | "fyi"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "member", "officer"],
      briefing_room_category: [
        "homebuilding",
        "safety_regulatory",
        "industry_news",
        "events_airshows",
        "eaa",
      ],
      briefing_room_status: [
        "pending_review",
        "published",
        "rejected",
        "archived",
      ],
      classified_category: [
        "for-sale",
        "wanted",
        "hangar-space",
        "services",
        "training",
        "expertise-help",
        "free-giveaway",
        "miscellaneous",
      ],
      classified_status: ["active", "expired", "hidden"],
      hangar_talk_post_type: ["question", "help_wanted", "fyi"],
    },
  },
} as const
